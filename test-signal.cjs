'use strict';
// Run "node test-signal.cjs" alongside signal.js. No audio output or packages.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, 'signal.js'), 'utf8');
const SignalEngine = new Function(code + '\nreturn SignalEngine;')();

function fixture(n=2048, sampleRate=48000) {
  const db = new Float32Array(n/2).fill(-Infinity);
  const wave = new Float32Array(n);
  return {
    context: {sampleRate}, fftSize: n, minDecibels: -100, maxDecibels: -30,
    db, wave,
    getFloatFrequencyData(out) { out.set(db); },
    getFloatTimeDomainData(out) { out.set(wave); }
  };
}

const engine = new SignalEngine();
let ticks = 0;
for (const rate of [8000, 44100, 48000, 96000]) {
  for (let power=5; power<=13; power++) {
    const n = 2 ** power, a = fixture(n, rate);
    const first = engine.read(a, ticks+=16);
    assert.equal(first.rms,0);
    assert.equal(first.bpm,0);
    assert.equal(first.peakHz,0);
    assert.equal(first.hit,false);
    assert.equal(first.freq.length,n/2);
    assert.equal(first.time.length,n);
    assert.equal(first.bands.length,192);
    assert.equal(first.peaks.length,192);
    a.wave.fill(.125);
    for (let i=0;i<n/2;i++) a.db[i]=-105 + (i*7)%106;
    for (const log of [false, true]) {
      const frame = engine.read(a, ticks+=16, 1.25, log);
      assert.strictEqual(frame,first);
      assert.equal(frame.rms,.125);
      for (const arr of [frame.bands,frame.peaks]) assert.ok(arr.every(v=>v>=0 && v<=1));
      assert.ok(frame.bands.some(v=>v>0));
      for (const v of [frame.bass, frame.mid, frame.treble, frame.energy]) assert.ok(v>=0 && v<=1);
      for (let i=0;i<n/2;i++) assert.equal(frame.freq[i],Math.max(0,Math.min(255, Math.floor((a.db[i]+100)*255/70))));
    }
  }
}
console.log('PASS: 9 FFT sizes × 4 sample rates × 2 scales, stable frames and byte mapping.');

{
  engine.reset();
  const a = fixture(2048);
  // Known parabolic peak partway between two FFT bins.
  for (let i=16;i<21;i++) a.db[i] = -15 - 8*(i - 18.25)**2;
  for (let i=0;i<a.wave.length;i++) a.wave[i]=Math.sin(2*Math.PI*18.25*i/2048)*.25;
  const f = engine.read(a, 0);
  assert.equal(f.peakHz,428);
  assert.ok(Math.abs(f.rms - .25/Math.SQRT2)<.001);
  assert.ok(f.mid>0 && f.bass===0 && f.treble===0);
  assert.equal(f.hit,false);
  assert.equal(f.freq[18],255);
  assert.equal(f.freq[19],255);
  const peak = Math.max(...f.peaks);
  assert.ok(peak>.8);
  for(let i=1;i<40;i++) assert.equal(engine.read(a,i*20).hit,false);
  const held = f.peaks.slice();
  a.wave.fill(0);
  assert.equal(engine.read(a,800).peakHz,0);
  a.db.fill(-Infinity);
  assert.deepEqual(engine.read(a,900).peaks,held);
  assert.ok(Math.max(...engine.read(a,1100).peaks)<peak);
  engine.reset();
  assert.equal(f.flash,0);
  assert.equal(Math.max(...f.peaks),0);
  a.db[5] = -15;
  a.wave.fill(.25);
  assert.equal(engine.read(a,2000).hit,false);
  assert.ok(f.bass>0 && f.mid===0 && f.treble===0);
  a.db.fill(-Infinity);
  a.db[200] = -15;
  assert.equal(engine.read(a,2500).hit,false);
  assert.ok(f.treble>0 && f.mid===0 && f.bass===0);
}
console.log('PASS: interpolated peak, RMS, silence, constant input, splits, peak hold, reset, long time gap.');

function simulate({bpm=120, fps=60, smooth=.82, sensitivity=1.25, jitter=0, missed=[], sequence=[]}) {
  const a = fixture(1024);
  engine.reset();
  // Abstract amplitude bursts and dB peaks only. No audio data leaves this process.
  let now = 0, previous = 0, next = 300, position = 0, level = 0;
  const hits = [], estimates = [];
  const period = 60000/bpm, end = 300 + period * 11 + 120;
  let burst = -Infinity;
  for (let i=0; now<end; i++) {
    if (now>=next) {
      if (!missed.includes(position)) burst = next;
      next += sequence[position%sequence.length] || period;
      position++;
    }
    const x = Math.exp(-(now-burst)/65) * .24;
    level = smooth*level + (1-smooth)*x;
    a.wave.fill(x+.004);
    for (let j=1; j<10; j++) a.db[j]=20*Math.log10((.0001+level)/j);
    const f=engine.read(a,now,sensitivity);
    if(f.hit) hits.push(now);
    if(f.bpm) estimates.push(f.bpm);
    if(hits.length < 5) assert.equal(f.bpm,0);
    previous = now;
    now += 1000/fps * (1 + jitter * Math.sin(713*i));
  }
  const last = engine.frame.bpm;
  a.wave.fill(0);
  a.db.fill(-Infinity);
  for (let i=0;i<150;i++) engine.read(a, previous+=20);
  assert.equal(engine.frame.bpm,0);
  return {hits:hits.length, last, estimates};
}

for (const opts of [
  {bpm:120,fps:60}, {bpm:90,fps:30}, {bpm:150,fps:60}, {bpm:75,fps:30,smooth:.95},
  {bpm:100,fps:60,sensitivity:2.2}, {bpm:120,fps:60,jitter:.35,missed:[4,7]}
]) {
  const result = simulate(opts);
  assert.ok(Math.abs(result.last-opts.bpm)<=2, JSON.stringify([opts,result]));
  assert.equal(result.hits,12-(opts.missed?.length || 0));
  console.log('PASS: synthetic onset envelopes',opts,'=>',result.hits,'hits,',result.last,'BPM.');
}
assert.equal(simulate({sequence:[270,580,390,830,1050,310,750,590,400]}).last,0);
console.log('PASS: irregular intervals withheld, tempo clears after silence.');
