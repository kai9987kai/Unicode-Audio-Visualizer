// Browser-independent timing. Supply an AnalyserNode and a monotonic clock in ms.
// The returned frame and its arrays are reused, so copy them for a frozen frame.
class SignalEngine {
  constructor() {
    this.frame = {
      freq: new Uint8Array(0), time: new Float32Array(0),
      bands: new Float32Array(192), peaks: new Float32Array(192)
    };
    this.edges = new Float32Array(193);
    this.holdUntil = new Float64Array(192);
    this.intervals = [];
    this.reset();
  }

  reset() {
    const f = this.frame;
    f.freq.fill(0);
    f.time.fill(0);
    f.bands.fill(0);
    f.peaks.fill(0);
    f.bass = f.mid = f.treble = f.energy = f.rms = f.peakHz = f.bpm = f.flash = 0;
    f.hit = false;
    this.levels?.fill(0);
    this.holdUntil.fill(0);
    this.intervals.length = 0;
    this.mean = this.variance = 0;
    this.lastHit = this.lastTime = -Infinity;
  }

  // A median-like cluster of recent inter-onset intervals. Give skipped beats
  // half weight, and require four direct matches before showing a tempo.
  tempo() {
    const list = this.intervals;
    let best = 0, period = 0;
    for (const t of list) {
      if (t < 250 || t > 1000) continue;
      let count = 0, total = 0, score = 0;
      for (const d of list) {
        if (Math.abs(d - t) <= t * .12) {
          count++;
          total += d;
          score++;
        } else if (Math.abs(d - 2*t) <= t * .16) score += .5;
      }
      if (count >= 4 && score >= list.length * .65 && score > best) {
        period = total / count;
        best = score;
      }
    }
    return period ? Math.round(60000 / period) : 0;
  }

  read(analyser, nowMs, sensitivity = 1.25, logScale = true) {
    const f = this.frame, n = analyser.fftSize, rate = analyser.context.sampleRate;
    const bins = n / 2, step = rate / n;
    if (n !== f.time.length || this.rate !== rate) {
      f.freq = new Uint8Array(bins);
      f.time = new Float32Array(n);
      this.db = new Float32Array(bins);
      this.levels = new Float32Array(bins);
      this.rate = rate;
      this.logScale = undefined;
      this.reset();
    }
    const gap = nowMs - this.lastTime;
    if (gap < 0 || gap > 350) this.reset(); // Do not infer beats across a suspended tab.
    const dt = Math.min(350, Math.max(0, gap));
    const {db, levels, edges, holdUntil} = this;
    if (this.logScale !== logScale) {
      this.logScale = logScale;
      f.peaks.fill(0);
      holdUntil.fill(0);
      const first = Math.max(1, 20 / step);
      for (let i = 0; i <= 192; i++) {
        edges[i] = logScale ? first * (bins / first) ** (i/192) : bins * i/192;
      }
    }

    analyser.getFloatTimeDomainData(f.time);
    analyser.getFloatFrequencyData(db);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const v = f.time[i];
      sum += v * v;
      if (Math.abs(v) > 1) f.time[i] = Math.sign(v);
    }
    const rms = Math.sqrt(sum / n);
    const min = analyser.minDecibels, scale = 255 / (analyser.maxDecibels - min);
    let peak = 0, bass = 0, mid = 0, high = 0, bMax = 0, mMax = 0, hMax = 0;
    let flux = 0, lowFlux = 0;
    const lo = Math.max(1, Math.ceil(20 / step));
    const split1 = Math.min(bins, Math.ceil(250 / step));
    const split2 = Math.min(bins, Math.ceil(4000 / step));
    for (let i = 0; i < bins; i++) {
      // Reconstruct byte frequency data from the same spectrum as the peak.
      f.freq[i] = Math.min(255, Math.max(0, (db[i] - min) * scale));
      const v = Math.max(0, Math.min(1, (db[i] + 90) / 76));
      const rise = Math.max(0, v - levels[i]);
      levels[i] = v;
      if (i < lo) continue;
      if (!peak || db[i] > db[peak]) peak = i;
      flux += rise * rise;
      if (i < split1) {
        lowFlux += rise * rise;
        bass += v*v;
        bMax = Math.max(bMax, v);
      } else if (i < split2) {
        mid += v*v;
        mMax = Math.max(mMax, v);
      } else {
        high += v*v;
        hMax = Math.max(hMax, v);
      }
    }

    // Quadratic interpolation in dB reduces peak-bin quantisation error.
    f.peakHz = 0;
    if (rms > 1e-5 && peak && db[peak] > -115) {
      const a = db[peak-1], b = db[peak], c = db[peak+1];
      const offset = .5 * (a - c) / (a - 2*b + c);
      f.peakHz = Math.round((peak + (Math.abs(offset) <= .5 ? offset : 0)) * step);
    }
    f.bass = .5 * (bMax + Math.sqrt(bass / Math.max(1, split1-lo)));
    f.mid = .5 * (mMax + Math.sqrt(mid / Math.max(1, split2-split1)));
    f.treble = .5 * (hMax + Math.sqrt(high / Math.max(1, bins-split2)));
    f.energy = (f.bass + f.mid + f.treble) / 3;

    // Interpolate narrow bands. Combine peak and RMS for wider bands so
    // high-frequency transients survive reduction to 192 display values.
    for (let i = 0; i < 192; i++) {
      const start = edges[i], end = edges[i+1];
      let v;
      if (end - start < 1) {
        const x = Math.min(bins-1, (start+end)*.5), a = Math.floor(x);
        v = levels[a] + (levels[Math.min(a+1, bins-1)] - levels[a]) * (x-a);
      } else {
        let max = 0, sum2 = 0;
        const a = Math.ceil(start), b = Math.min(bins, Math.ceil(end));
        for (let j = a; j < b; j++) {
          max = Math.max(max, levels[j]);
          sum2 += levels[j] * levels[j];
        }
        v = .55 * max + .45 * Math.sqrt(sum2 / Math.max(1, b-a));
      }
      f.bands[i] = v;
      // Compare at the same precision so sustained tones renew every peak.
      if (f.bands[i] >= f.peaks[i]) {
        f.peaks[i] = f.bands[i];
        holdUntil[i] = nowMs + 180;
      } else if (nowMs > holdUntil[i]) {
        f.peaks[i] = Math.max(v, f.peaks[i] - .00065 * Math.min(dt, nowMs-holdUntil[i]));
      }
    }

    // Positive spectral flux plus a broadband amplitude transient. Reduce the
    // RMS term for windows too short to resolve typical bass periods.
    const rise = Math.max(0, (rms - f.rms) / (rms + .025)) * Math.min(1, n / (rate*.015));
    const novelty = .70 * Math.sqrt(flux / (.05 + bass + mid + high))
                  + .30 * Math.sqrt(lowFlux / (.05 + bass)) + .55 * rise;
    const gate = sensitivity * (.045 + this.mean + .9 * Math.sqrt(this.variance));
    const age = nowMs - this.lastHit;
    if (age > 2000) {
      this.intervals.length = 0;
      f.bpm = 0;
    }
    f.hit = Number.isFinite(this.lastTime) && dt > 0 && rms > .002 && age >= 190 && novelty > gate;
    if (f.hit) {
      if (age <= 2000) {
        this.intervals.push(age);
        if (this.intervals.length > 12) this.intervals.shift();
      }
      f.bpm = this.tempo();
      this.lastHit = nowMs;
    }
    if (Number.isFinite(this.lastTime)) {
      const alpha = 1 - Math.exp(-dt / 850);
      const delta = novelty - this.mean;
      this.mean += alpha * delta;
      this.variance = (1-alpha) * (this.variance + alpha * delta * delta);
    }
    f.flash = f.hit ? 1 : f.flash * Math.exp(-dt / 145);
    f.rms = rms;
    this.lastTime = nowMs;
    return f;
  }
}
