// Canvas modes share a bounded ring of spectral slices. The display order
// wraps at the write cursor, so the spectrogram never reads the canvas back.
class ExtraModes {
  constructor() {
    this.history = Array.from({length:384}, () => new Float32Array(192));
    this.xs = new Float32Array(161);
    this.ys = new Float32Array(161);
    this.dots = new Float32Array(161);
    this.reset();
  }
  reset() {
    this.cursor = this.used = this.elapsed = 0;
    this.image = this.preview = null;
  }

  palette(colors) {
    const key = colors.join('/');
    if (this.key === key) return;
    this.key = key;
    this.image = null;
    const ramp = stops => {
      const rgb = stops.map(c => c.slice(1).match(/../g).map(n => parseInt(n,16)));
      return Array.from({length:256}, (_,i) => {
        const u = i/255*(rgb.length-1), k = Math.min(rgb.length-2,Math.floor(u));
        return rgb[k].map((v,j) => Math.round(v+(rgb[k+1][j]-v)*(u-k)));
      });
    };
    this.ink = ramp(colors).map(rgb => 'rgb('+rgb.join(',')+')');
    this.heat = ramp(['#050a12','#081023','#151734',...colors.slice().reverse(),'#f4ffff']);
  }

  // Keep generated standby imagery separate from measured audio.
  remember(s,o) {
    if (this.preview !== !!o.preview) {
      this.reset();
      this.preview = !!o.preview;
      if (this.preview) {
        for (let x=0; x<this.history.length; x++) {
          const row = this.history[x], a = x*.046;
          const transient = .24*Math.exp(-.42*(x%19));
          for (let y=0; y<192; y++) {
            const offset = 12*Math.sin(a*.62+y*.05) + 7*Math.sin(a+y*.084);
            const v = s.bands[Math.max(0,Math.min(191,Math.round(y+offset)))];
            row[y] = Math.min(1, (.64+.19*Math.sin(a*2+y*.17)+.13*Math.sin(a*3.1-y*.12))*v +
              transient + .18*Math.sin(y*.68+a)*Math.sin(y*.68+a)*v);
          }
        }
        this.used = this.history.length;
      }
    }
    if (o.advance) this.elapsed += Math.min(.1,Math.max(0,o.dt));
    if (o.advance && (!this.used || this.elapsed >= 1/30)) {
      this.elapsed %= 1/30;
      this.history[this.cursor].set(s.bands);
      if (this.image) this.paintColumn(this.cursor);
      this.cursor = (this.cursor+1)%this.history.length;
      this.used = Math.min(this.history.length,this.used+1);
    }
  }

  draw(c,w,h,mode,s,o) {
    if (w<2 || h<2) return;
    this.palette(o.colors);
    this.remember(s,o);
    c.save();
    try {
      c.lineJoin = 'round';
      c.lineCap = 'round';
      if (mode==='bars' || mode==='wave') this.scope(c,w,h,s,o,mode==='wave');
      if (mode==='radial' || mode==='matrix') this.corona(c,w,h,s,o,mode==='matrix');
      if (mode==='spectrogram') this.spectrogram(c,w,h,o);
      if (mode==='tunnel') this.tunnel(c,w,h,s,o);
      if (mode==='terrain') this.terrain(c,w,h,s,o);
    } finally { c.restore(); c.beginPath(); }
  }

  gradient(c,w,colors) {
    const g = c.createLinearGradient(0,0,w,0);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }

  halo(c,x,y,r,color,alpha) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color+'00');
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(x-r,y-r,2*r,2*r);
    c.globalAlpha = 1;
  }

  dust(c,w,h,s,o) {
    if (!o.particles) return;
    for (let k=0; k<108; k++) {
      const p = (k*.618034)%1;
      const q = (k*.754878+o.t*(.024+.014*Math.sin(k)))%1;
      const size = (k%11===0 ? 2 : 1)*(.74+s.treble*.62+s.flash*.25);
      c.globalAlpha = Math.sin(q*Math.PI)*(.13+.66*s.bands[k%192]);
      c.fillStyle = this.ink[Math.floor(255*p)];
      c.fillRect(p*w,(1-q)*h,size,size);
    }
    c.globalAlpha = 1;
  }

  // A true bipolar time trace and a log/linear spectrum sharing the same frame.
  scope(c,w,h,s,o,wave) {
    const ink = this.gradient(c,w,o.colors);
    const n = 2*Math.floor(Math.min(w/3.8,Math.max(36,o.density*(o.mirror?2:1)))/2) || 2;
    const dx = .94*w/n, bw = Math.max(.8,dx-Math.min(3,dx*.26));
    const base = (wave ? .88 : .825)*h, amp = (wave ? .24 : .61)*h, mid = h*(wave ? .45 : .48);
    if (o.glow) {
      this.halo(c,w*.27,mid,.54*h,o.colors[0],.04+s.bass*.08);
      this.halo(c,w*.73,mid,.6*h,o.colors[3],.05+s.treble*.1);
    }
    this.dust(c,w,h,s,o);
    c.fillStyle = ink;
    c.globalAlpha = .32;
    c.fillRect(.03*w,base,.94*w,1);
    for (let i=0; i<n; i++) {
      const u = i/(n-1), x = .03*w+(i+.5)*dx-bw/2;
      const q = o.mirror ? (i<n/2 ? n/2-i-1 : i-n/2) : i;
      const stride = 192*(o.mirror?2:1)/n;
      const start = Math.floor(q*stride), end = Math.max(start+1,Math.floor((q+1)*stride));
      let v=0, peak=0;
      for (let j=start; j<end; j++) {
        v = Math.max(v,s.bands[j]);
        peak = Math.max(peak,s.peaks[j]);
      }
      const y = base-amp*v;
      c.fillStyle = this.ink[Math.round(u*255)];
      c.globalAlpha = (wave ? .4 : .94)*(.32+.68*v);
      c.fillRect(x,y,bw,base-y);
      c.globalAlpha = .11+.09*v;
      c.fillRect(x,base+3,bw,(base-y)*.16);
      if (o.peak && peak>.012) {
        c.globalAlpha = wave ? .57 : .98;
        c.fillRect(x,base-amp*peak-4,bw,1.65);
      }
    }
    c.fillStyle = ink;
    c.globalAlpha = .12;
    c.fillRect(.03*w,mid,.94*w,1);
    for (let i=0; i<=80; i++) {
      const d = i%10 ? 2 : 6;
      c.fillRect(w*(.03+i*.94/80),mid-d,1,2*d);
    }
    const samples = s.time, N = samples.length;
    const span = Math.min(N,wave?1536:1024);
    const count = Math.max(2,Math.min(span,Math.round(w*1.3)));
    let range = .55;
    for (let i=N-span; i<N; i++) range = Math.max(range,Math.abs(samples[i]));
    const a = h*(wave ? .315 : .236)/range;
    c.beginPath();
    for (let i=0; i<count; i++) {
      const u = i/(count-1);
      const v = samples[N-span+Math.round(u*(span-1))];
      const x = w*(.03+.94*u), y = mid-v*a;
      if (i===0) c.moveTo(x,y); else c.lineTo(x,y);
    }
    c.strokeStyle = ink;
    if (o.glow) {
      c.globalAlpha = .27;
      c.lineWidth = wave?6:4;
      c.stroke();
    }
    c.globalAlpha = .97;
    c.lineWidth = wave?2.4:1.5;
    c.stroke();
    c.globalAlpha = wave ? .75 : .9;
    c.lineWidth = wave ? .85 : 1;
    c.strokeStyle = '#efffff';
    c.stroke();
  }

  corona(c,w,h,s,o,matrix) {
    const tau = Math.PI*2, size = Math.min(w,h), radius = size*(.188+s.flash*.018);
    const n = Math.max(56,Math.min(320,2*o.density));
    if (o.glow) {
      this.halo(c,w*.5,h*.5,.55*size,o.colors[2],.05+.12*s.energy);
      this.halo(c,w*.5,h*.5,radius*1.3,o.colors[0],.03+.11*s.bass);
    }
    this.dust(c,w,h,s,o);
    c.translate(w*.5,h*.5);
    c.rotate(o.angle-Math.PI/2);
    const intensity = matrix ? .53 : 1;
    const width = Math.max(1,tau*radius/n*.63);
    for (let i=0; i<n; i++) {
      const u = i/n, ca = Math.cos(u*tau), sa = Math.sin(u*tau);
      const j = Math.round(191*(o.mirror ? 1-Math.abs(u*2-1) : u));
      const v = s.bands[j], inner = radius+size*.014;
      const outer = inner+size*(.012+v*.247);
      c.strokeStyle = this.ink[Math.round(127.5-127.5*Math.cos(tau*u-.4))];
      c.beginPath();
      c.moveTo(ca*inner,sa*inner);
      c.lineTo(ca*outer,sa*outer);
      c.globalAlpha = intensity*(.38+v*.6);
      c.lineWidth = width;
      c.stroke();
      if (o.glow) {
        c.globalAlpha = intensity*.11;
        c.lineWidth = width*3;
        c.stroke();
      }
      if (o.peak) {
        const peak = inner+size*(.024+s.peaks[j]*.247);
        c.globalAlpha = intensity*.7;
        c.lineWidth = width*.61;
        c.beginPath();
        c.moveTo(ca*peak,sa*peak);
        c.lineTo(ca*(peak+1.6),sa*(peak+1.6));
        c.stroke();
      }
    }
    c.globalAlpha = intensity*.65;
    c.strokeStyle = o.colors[1];
    c.lineWidth = 1;
    c.beginPath();
    c.arc(0,0,radius,0,tau);
    c.stroke();
    c.setLineDash([1,4]);
    c.beginPath();
    c.arc(0,0,radius*.76,0,tau);
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = intensity*.82;
    c.strokeStyle = '#d8fffc';
    c.beginPath();
    for (let i=0; i<360; i++) {
      const a = tau*i/360, v = s.time[Math.floor(s.time.length*i/360)];
      const r = radius*(.87+v*.3);
      c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    c.closePath();
    c.stroke();
    if (!matrix) return;
    // The application adds the selected Unicode matrix on top of this scan.
    c.rotate(-o.angle+Math.PI/2);
    const columns = Math.max(14,Math.min(84,Math.round(w/14)));
    for (let i=0; i<columns; i++) {
      const u = (i+.5)/columns, x = (u-.5)*w;
      const y = h*((i*.618+o.t*(.09+.028*Math.cos(i)))%1-.5);
      const amp = s.bands[Math.round(191*u)];
      c.fillStyle = this.ink[Math.round(u*255)];
      for (let j=0; j<12; j++) {
        c.globalAlpha = (.13+.61*amp)*(1-j/12)**2;
        c.fillRect(x-1.5,y-j*10,j?1:4,j?7:3);
      }
    }
  }

  paintColumn(x) {
    const values = this.history[x], pixels = this.column.data;
    for (let y=0; y<192; y++) {
      const rgb = this.heat[Math.round(values[191-y]*255)];
      pixels[y*4] = rgb[0];
      pixels[y*4+1] = rgb[1];
      pixels[y*4+2] = rgb[2];
      pixels[y*4+3] = 255;
    }
    this.image.putImageData(this.column,x,0);
  }

  spectrogram(c,w,h,o) {
    const length = this.history.length, k = this.cursor;
    if (!this.image) {
      const tile = document.createElement('canvas');
      tile.width = length;
      tile.height = 192;
      this.image = tile.getContext('2d');
      this.column = this.image.createImageData(1,192);
      for (let i=0; i<this.used; i++) this.paintColumn(i);
    }
    const x = .03*w, y = .128*h, a = w-2*x, b = h-2*y;
    const seam = Math.round(a*(1-k/length));
    c.imageSmoothingEnabled = true;
    if (seam>0) c.drawImage(this.image.canvas,k,0,length-k,192,x,y,seam,b);
    if (k && seam<a) c.drawImage(this.image.canvas,0,0,k,192,x+seam,y,a-seam,b);
    c.fillStyle = '#c9e6ff';
    c.globalAlpha = .1;
    for (let r=0; r<=8; r++) c.fillRect(x,y+r*b/8,a,1);
    for (let r=0; r<=12; r++) c.fillRect(x+r*a/12,y,1,b);
    c.fillStyle = o.colors[0];
    c.globalAlpha = .96;
    c.fillRect(x+a,y,1.8,b);
  }

  // Perspective projection of a curved tube with a travelling spectral wall.
  tunnel(c,w,h,s,o) {
    const tau = 2*Math.PI, n = Math.max(48,Math.min(144,o.density+24));
    const depth = 34, scroll = o.t*.146, tile = scroll*depth%1;
    const {xs,ys,dots} = this;
    const scale = Math.min(w,h)*.57+Math.max(w,h)*.27;
    if (o.glow) this.halo(c,w*.5,h*.5,.59*scale,o.colors[2],.12+.12*s.mid);
    c.translate(w*.5,h*.5);
    for (let r=depth; r>=1; r--) {
      const z = (r-tile)/depth, k = 1-z;
      const R = scale*.105/(z+.088);
      const cx = R*.26*Math.sin(o.angle+z*5), cy = R*.24*Math.cos(o.angle+z*7);
      const angle = o.angle+z*2.4;
      const tint = this.ink[Math.round(255*z**.74)];
      c.strokeStyle = tint;
      c.fillStyle = tint;
      c.lineWidth = 1;
      c.beginPath();
      for (let i=0; i<n; i++) {
        const u = i/n, a = tau*u+angle;
        const j = Math.round(191*(o.mirror ? 1-Math.abs(u*2-1) : u));
        const v = s.bands[j];
        const radius = R*(.92+.16*v+.085*Math.cos(4*a+5*z)+.065*Math.sin(7*a-6*z)+s.flash*.04);
        xs[i] = cx+Math.cos(a)*radius*1.18;
        ys[i] = cy+Math.sin(a)*radius;
        dots[i] = (.48+2.4*k*k)*(.38+1.1*v);
        c.lineTo(xs[i],ys[i]);
      }
      c.closePath();
      c.globalAlpha = Math.min(1,k*4)*(o.particles ? .31 : .68);
      c.stroke();
      if (o.glow && k>.65) {
        c.globalAlpha *= .26;
        c.lineWidth = 4;
        c.stroke();
      }
      if (o.particles) {
        c.beginPath();
        for (let i=0; i<n; i++) {
          const d = dots[i];
          c.rect(xs[i]-d*.5,ys[i]-d*.5,d,d);
        }
        c.globalAlpha = Math.min(1,k*3)*(.65+.34*s.bass);
        c.fill();
      }
    }
  }

  // Draw the oldest rows first. Opaque silhouettes hide grid lines behind
  // nearer ridges without per-pixel depth sorting or a GPU dependency.
  terrain(c,w,h,s,o) {
    const rows = 36, n = Math.min(160,Math.max(48,Math.round(o.density*1.5)));
    if (o.glow) this.halo(c,w*.5,h*.33,h*.54,o.colors[3],.12+.12*s.energy);
    this.dust(c,w,h,s,o);
    const X = this.xs, Y = this.ys;
    const oldest = Math.min(rows,Math.floor((this.used-1)/2));
    const shift = o.rotate ? .055*Math.sin(o.angle) : 0;
    for (let r=oldest; r>=0; r--) {
      const age = r*2;
      const samples = this.history[(this.cursor+this.history.length-1-age)%this.history.length];
      const z = 1/(1+2.35*r/rows), k = (z-.2985)/.7015;
      const width = w*(.34+.79*z), cx = w*(.5+shift*(1-z));
      const y = h*(.34+.58*k), amp = h*(.13+.2*z);
      const ink = this.ink[Math.min(255,Math.round(255*r/rows))];
      c.strokeStyle = ink;
      c.lineWidth = 1;
      c.globalAlpha = .24+.17*k;
      c.beginPath();
      for (let i=0; i<=n; i++) {
        const u = i/n, j = Math.round(191*(o.mirror? Math.abs(u*2-1):u));
        const v = .5*samples[j]+.25*(samples[Math.max(0,j-1)]+samples[Math.min(191,j+1)]);
        const x = cx+(u-.5)*width, py = y-amp*v;
        if (r<oldest && i%4===0) {
          c.moveTo(X[i],Y[i]);
          c.lineTo(x,py);
        }
        X[i] = x;
        Y[i] = py;
      }
      c.stroke();
      c.globalAlpha = 1;
      c.fillStyle = '#070c17';
      c.beginPath();
      for (let i=0; i<=n; i++) c.lineTo(X[i],Y[i]);
      c.lineTo(X[n],h);
      c.lineTo(X[0],h);
      c.fill();
      c.beginPath();
      for (let i=0; i<=n; i++) c.lineTo(X[i],Y[i]);
      c.lineWidth = r===0 ? 2 : 1;
      c.globalAlpha = .43+.57*k;
      c.stroke();
      if (o.glow && r<5) {
        c.lineWidth *= 4;
        c.globalAlpha = .085;
        c.stroke();
      }
    }
  }
}
