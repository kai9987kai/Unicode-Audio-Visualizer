// Rendering is independent of the transport. Only the canvas is captured.
// Store the glyph rows alongside the pixels for copy and UTF-8 downloads.
const palettes = {
  Aurora:['#70ffb8','#35f3ef','#5998ff','#be76ff'],
  Sunset:['#ffe792','#ff9e60','#ff537b','#c139b3'],
  Glacier:['#c0fcff','#70e7ff','#1499ff','#4b46ff'],
  Orchid:['#ffd1fa','#ff73da','#ba5bff','#7121fa'],
  Citrus:['#fff6b4','#eeff56','#adf769','#2acc93'],
  Silver:['#ffffff','#dce6ef','#a9bad2','#687c9e']
};
const sets={blocks:' ▁▂▃▄▅▆▇█',braille:' ⡀⢀⠢⢆⡜⣤⢻⣷⣿',shades:' ░▒▓█',spark:' ·✧✦✺✹✸✷✶',wave:' ▁▂▃▄▅▆▇█',ascii:' .:-=+*#%@',geo:' ·∘◇◎◈◆◉',binary:' 01',matrix:' 01░▒▓█∆∴∵⌁⌬⌘✦✧◇◆◎◌◍'};
const modes={flow:'Flow Field',bars:'Bars',wave:'Wave',radial:'Radial',matrix:'Matrix',spectrogram:'Spectrogram',tunnel:'Tunnel',terrain:'Terrain'};
const longNames={bars:'Unicode Bars',wave:'Unicode Wave',radial:'Radial Spectrum',matrix:'Glyph Matrix',spectrogram:'Spectrogram Trail'};
const clamp=(a,b=0,c=1)=>Math.min(c,Math.max(b,a));
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
function glyphSet(o) {
  if(o.charset!=='custom')return Array.from(sets[o.charset]);
  const text=o.custom.trim();
  if(!text)return Array.from(sets.ascii);
  const glyphs=segmenter?Array.from(segmenter.segment(text),x=>x.segment):Array.from(text);
  return [' ',...glyphs.slice(0,32)];
}
function previewData(){
  const bands=Float32Array.from({length:192},(_,i)=>clamp(.36+.19*Math.sin(.178*i)+.11*Math.sin(i*.46)+.18*Math.sin(.069*i)+.16*Math.cos(i*3.74),.055,.98));
  return {bands,peaks:bands.map((a,i)=>Math.min(1,a+.08+.04*Math.sin(i))),time:Float32Array.from({length:1024},(_,i)=>(.28*Math.sin(.035*i)+.14*Math.sin(.078*i)+.04*Math.cos(.269*i))*(.58+.4*Math.cos(i*.044))),bass:.58,mid:.35,treble:.2,energy:.41,flash:0,rms:0,peakHz:0,bpm:0};
}
function gradient(ctx,w,colors) {
  const g=ctx.createLinearGradient(0,0,w,0);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
}
function shade(ctx,w,h,colors,glow){
  ctx.fillStyle='#05080e';ctx.fillRect(0,0,w,h);
  if(glow)for(let i=0;i<3;i++){
    const x=w*(.17+.33*i),y=h*(.53-.055*i),r=Math.max(h*.72,w*.38);
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,colors[[0,2,3][i]]+'16');g.addColorStop(1,colors[[0,2,3][i]]+'00');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  }
  ctx.fillStyle='#c9e6ff17';
  for(let x=10.5;x<w;x+=22)for(let y=9.5;y<h;y+=22)ctx.fillRect(x,y,1,1);
}
function hash(i){let x=Math.imul((i^0x6e624eb7),0x9e3779b1);x^=x>>>16;x=Math.imul(x,0x21f0aaad);return ((x^(x>>>15))>>>0)/4294967296}
// Splat the threads and the soft light onto shared intensity buffers. A single
// pixel pass composites all the strands, with a cached per-column colour ramp.
class LightField {
  constructor(){this.stamp=''}
  begin(c,w,h,colors,glow){
    const d=Math.min(c.canvas.width/w,1.8,Math.sqrt(1350000/(w*h)));
    const W=Math.max(1,Math.round(w*d)),H=Math.max(1,Math.round(h*d));
    const stamp=[W,H,glow,...colors].join('|');
    if(stamp!==this.stamp){
      this.stamp=stamp;this.W=W;this.H=H;
      this.sheet=document.createElement('canvas');this.sheet.width=W;this.sheet.height=H;
      this.g=this.sheet.getContext('2d',{alpha:false,willReadFrequently:true});
      const g=this.g;
      g.save();g.scale(W/w,H/h);shade(g,w,h,colors,glow);g.restore();
      this.base=g.getImageData(0,0,W,H).data;
      g.fillStyle=gradient(g,W,colors);g.fillRect(0,0,W,1);
      this.ramp=g.getImageData(0,0,W,1).data;
      this.img=g.createImageData(W,H);
      this.l=new Float32Array(W*H);
      this.sw=(W>>2)+2;this.sh=(H>>2)+2;
      this.diffuse=new Float32Array(this.sw*this.sh);
    }
    this.l.fill(0);this.diffuse.fill(0);
    this.dx=W/w;this.dy=H/h;this.glow=glow;
  }
  point(x,y,power,size){
    x*=this.dx;y*=this.dy;
    const w=this.W,h=this.H,a=x|0,b=y|0;
    if(x<0||a>=w-1||y<0||b>=h-1)return;
    const p=a+b*w,f=x-a,g=y-b,k=power*size*size*this.dx*this.dy,l=this.l;
    l[p]+=k*(1-f)*(1-g);l[p+1]+=k*f*(1-g);
    l[p+w]+=k*(1-f)*g;l[p+w+1]+=k*f*g;
  }
  strand(y,n,light,haze,seed){
    const l=this.l,w=this.W,h=this.H,dy=this.dy,scale=this.dx;
    let y0=y[0]*dy;
    for(let i=1;i<=n;i++){
      const y1=y[i]*dy,m=(y1-y0)*n/w;
      const start=Math.ceil((i-1)*w/n),end=Math.ceil(i*w/n);
      let v=y0+(start-(i-1)*w/n)*m;
      const k=Math.min(2.4,Math.sqrt(1+m*m))*light*scale;
      for(let x=start;x<end;x++,v+=m){
        const b=v|0;if(v<0||b>=h-1)continue;
        const p=b*w+x;l[p]+=k*(1-(v-b));l[p+w]+=k*(v-b);
        if(this.glow)this.diffuse[(b>>2)*this.sw+(x>>2)]+=haze*.076*scale;
      }
      if(!(i%2))this.point((i-.54)*w/(this.dx*n),y[i],.42,.62+hash(i*353+seed)*.96);
      y0=y1;
    }
  }
  blend(c,w,h){
    const W=this.W,H=this.H,l=this.l,src=this.base,dest=this.img.data,ramp=this.ramp;
    const glow=this.diffuse,sw=this.sw,sh=this.sh;
    if(this.glow){
      // Separable low-pass filter at one quarter of the output resolution.
      for(let j=0;j<2;j++){
        for(let y=0;y<sh;y++){
          let t=0;
          for(let i=y*sw;i<(y+1)*sw;i++){t+=.52*(glow[i]-t);glow[i]=t}
          for(let i=(y+1)*sw-1;i>=y*sw;i--){t+=.52*(glow[i]-t);glow[i]=t}
        }
        for(let x=0;x<sw;x++){
          let t=0;
          for(let i=x;i<glow.length;i+=sw){t+=.52*(glow[i]-t);glow[i]=t}
          for(let i=glow.length-sw+x;i>=0;i-=sw){t+=.52*(glow[i]-t);glow[i]=t}
        }
      }
    }
    for(let y=0,p=0;y<H;y++){
      const sy=(y>>2)*sw,fy=(y%4)*.25;
      for(let x=0;x<W;x++,p++){
        const i=p*4,a=x*4,q=sy+(x>>2),fx=(x%4)*.25;
        const h0=glow[q]+fx*(glow[q+1]-glow[q]);
        const h1=glow[q+sw]+fx*(glow[q+sw+1]-glow[q+sw]);
        const k=Math.min(1.95,l[p]+h0+(h1-h0)*fy);
        dest[i]=src[i]+k*ramp[a];dest[i+1]=src[i+1]+k*ramp[a+1];dest[i+2]=src[i+2]+k*ramp[a+2];dest[i+3]=255;
      }
    }
    this.g.putImageData(this.img,0,0);c.drawImage(this.sheet,0,0,w,h);
  }
}

class FlowField {
  constructor(){this.field=new LightField();this.heat=new Float32Array(0);this.y=new Float32Array(0)}
  // The same projected surface drives the luminous threads and character grid.
  draw(c,w,h,s,o,chars,mini=false){
    const {colors,preview}=o;
    const t=o.t*.64;
    const {sin,cos,PI}=Math, tau=PI*2;
    const n=mini?80:Math.round(clamp(w*.42,160,570)),slices=mini?15:51;
    const cols=mini?56:o.density*(o.mirror?2:1);
    const rows=mini?16:Math.round(clamp(h/w*cols*.72,20,76));
    const dx=w/cols,dy=h/rows;
    if(this.heat.length!==cols*rows)this.heat=new Float32Array(cols*rows);
    if(this.y.length!==n+1)this.y=new Float32Array(n+1);
    const {heat,y}=this;heat.fill(0);
    c.save();
    const field=this.field;field.begin(c,w,h,colors,o.glow);
    const ink=gradient(c,w,colors);
    c.fillStyle=ink;c.strokeStyle=ink;
    if(o.particles){
      const count=mini?130:Math.min(2200,Math.round(w*h/210));
      for(let i=0;i<count;i++){
        const a=hash(i*5),u=(hash(i*5+1)+t*(.006+a*.004))%1;
        const p=(hash(i*5+2)-.5)*.95;
        const v=.51+p*(.8+.2*cos(u*19))+sin(u*13+t+a*5)*.04;
        const d=hash(i*5+3),k=(.44+1.3*d*d)*(1+s.flash*.25);
        const power=(.07+.65*a*a)*clamp(1.36-2.8*Math.abs(v-.5));
        field.point(u*w,v*h,power,k);
        if(!mini&&d>.982)for(let offset=-2;offset<=2;offset++){field.point(u*w+offset,v*h,power,.86);field.point(u*w,v*h+offset,power,.86)}
      }
    }
    // A stack of depth slices with a travelling transverse displacement.
    const force=preview?1:clamp(.42+s.energy*.97+s.bass*.29+s.flash*.09,.4,1.36);
    const phase=o.angle*.66, drift=t*.65;
    const amp=h*force, half=1/(slices-1);
    for(let j=0;j<slices;j++){
      const z=j*half,d=z-.5,front=sin(z*PI), crest=Math.pow(Math.abs(cos(z*PI*2+.4)),7);
      const slide=d*.135+.041*sin(d*4+drift*.88);
      for(let i=0;i<=n;i++){
        const u=i/n,x=u+slide;
        const f=o.mirror?Math.abs(2*u-1):u;
        const band=s.bands[Math.round(f*191)], envelope=sin(u*PI);
        const swell=.086+.174*envelope+.02*cos(u*11+t);
        const a=tau*(1.55*x-.056)-drift+sin(z*3.1+phase)*.47;
        const b=tau*(2.48*x+.12)+d*2.78+drift*.7;
        const curve=(-.84*sin(a)+.28*sin(b)+.15*cos(tau*3.5*x+z*4.55-drift*1.4)) * swell;
        const depth=d*(.28+.155*sin(u*10+1.2+d*2+t*.49))+.076*sin(x*8+d*6.9+1+phase);
        const ripple=.013*sin(27*u+10*z+t*1.6)*cos(13*u-t)+.006*cos(48*u+7*z+t);
        const audio=preview?0:(band-s.energy)*(.105*front+.037)*sin(10*u+z*3.4+t)+.005*s.time[Math.floor(u*(s.time.length-1))];
        y[i]=h*(.515+depth*.85)+(curve+ripple+audio)*amp;
      }
      field.strand(y,n,.065+.14*front+.18*crest,.3+.53*crest,j);
      for(let i=0;i<cols;i++){
        const v=y[Math.min(n,Math.round((i+.5)*n/cols))]/dy-.5;
        const line=Math.floor(v),r=v-line;
        const val=(.19+.24*front+.39*crest)*(.7+hash(i*89+j)*.68);
        if(line>=0&&line<rows)heat[line*cols+i]+=val*(1-r);
        if(line>=-1&&line<rows-1)heat[(line+1)*cols+i]+=val*r;
      }
    }
    field.blend(c,w,h);
    const grid=[];
    for(let j=0;j<rows;j++){
      const row=[];
      for(let i=0;i<cols;i++){
        const index=j*cols+i;
        const v=heat[index],a=hash(index*67);
        const k=(1-Math.exp(-v*.79))*(.72+.4*a);
        let g=chars[Math.round(clamp(k)*(chars.length-1))];
        if(o.particles&&k<.05&&a>.965&&j>2&&j<rows-3)g=chars[1];
        row.push(g);
      }
      grid.push(row);
    }
    if(o.glyphs&&!mini)drawGrid(c,grid,w,h,ink,.84,0,1.04,o.charset==='custom');
    c.restore();
    return grid;
  }
}
// Single-column custom glyphs are fitted per grapheme, including emoji.
function drawGrid(c,grid,w,h,ink,opacity,offset,scale,custom){
  const cols=grid[0].length,dx=w/cols,dy=h/grid.length;
  const fs=Math.min(dy*1.18,dx*1.65)*scale;
  c.save();c.fillStyle=ink;c.globalAlpha=opacity;
  c.font=fs+'px "DejaVu Sans Mono",Consolas,monospace';c.textBaseline='middle';
  c.textAlign=custom?'center':'left';
  if(!custom && grid.some(row=>row.some(ch=>ch.codePointAt(0)>=0x2800 && ch.codePointAt(0)<=0x28ff))){
    const dot=clamp(Math.min(dx*.26,dy*.19),.65,3);
    const bits=[1,8,2,16,4,32,64,128];c.beginPath();
    for(let y=0;y<grid.length;y++){
      const row=grid[y];
      for(let x=0;x<cols;x++){
        if(row[x]===' ')continue;
        const mask=row[x].codePointAt(0)-0x2800;
        if(mask<0||mask>255){c.fillText(row[x],x*dx,(y+.5)*dy+offset,dx);continue}
        for(let k=0;k<8;k++)if(mask&bits[k])c.rect(dx*(x+.28+(k%2)*.44)-dot/2,offset+dy*(y+.14+(k>>1)*.24)-dot/2,dot,dot);
      }
    }
    c.fill();c.beginPath();c.restore();return;
  }
  const unit=c.measureText('M').width;
  grid.forEach((row,j)=>{
    const y=(j+.5)*dy+offset;
    if(!custom){
      c.save();c.translate(0,y);
      c.scale(dx/Math.max(.001,unit),1);
      c.fillText(row.join(''),0,0,cols*unit);c.restore();
    }else{
      for(let i=0;i<row.length;i++)if(row[i]!==' ')c.fillText(row[i],(i+.5)*dx,y,dx);
    }
  });
  c.restore();
}
function unicodeGrid(mode,s,o,chars){
  const count=mode==='matrix'?Math.max(24,Math.floor(o.density/1.4)):mode==='radial'?Math.max(32,o.density):o.density;
  const values=Array.from({length:count},(_,i)=>s.bands[Math.round(i*191/(count-1))]);
  const pick=v=>chars[Math.round(clamp(v)*(chars.length-1))];
  const mirror=row=>o.mirror?row.concat(row.slice().reverse()):row;
  const top=mirror(values.map(pick));
  if(mode==='bars')return [top];
  if(mode==='radial')return [top,mirror(values.map((v,i)=>i%3?' ':pick(1-v)))];
  if(mode==='spectrogram'||mode==='wave'){
    const wave=Array.from({length:14},()=>Array(count).fill(' '));
    for(let i=0;i<count;i++){
      const sample=s.time[Math.round(i*(s.time.length-1)/(count-1))];
      const y=Math.round(clamp(.5-sample*.86)*13);
      wave[y][i]=pick(.92);if(y<13)wave[y+1][i]='·';
    }
    return mode==='wave'?wave.map(mirror):[top,...wave.slice(5,9).map(mirror)];
  }
  if(mode==='matrix')return Array.from({length:18},(_,y)=>mirror(values.map((v,x)=>{
    const p=hash(x*787+y*179+Math.floor(o.t*9)*239);
    const z=v+s.time[(x*17+y*29)%s.time.length]*.25+.12*p;
    return z>1-(y+1)/18?(s.flash>.6&&p>.84?'✹':pick(.19+.81*z*p)):(p>.984?'·':' ');
  })));
  const n=top.length;
  return Array.from({length:19},(_,i)=>Array.from({length:n},(_,j)=>{
    const x=j/(n-1),y=i/18,v=values[Math.floor((o.mirror?Math.abs(x*2-1):x)*(count-1))];
    if(mode==='terrain')return pick(clamp((v-.8*(1-y)+.14*Math.cos(15*x+i*.7-o.t))*2));
    const a=Math.atan2(y-.5,x-.5);
    const r=Math.hypot((x-.5)*1.6,y-.5);
    const u=s.bands[Math.floor((a+Math.PI)/Math.PI*95.5)];
    return pick(Math.max(0,Math.cos(25*r+o.t*2+u*2))*(.28+v*.7)*clamp(4*r));
  }));
}
function scene(c,w,h,mode,s,o,extra,flow,mini=false){
  c.save();if(mode!=='flow')shade(c,w,h,o.colors,o.glow);
  const chars=glyphSet(o);let grid;
  if(mode==='flow'){
    extra.remember(s,o);
    grid=flow.draw(c,w,h,s,o,chars,mini);
  }else{
    extra.draw(c,w,h,mode,s,o);
    grid=unicodeGrid(mode,s,o,chars);
    if(o.glyphs&&(!mini||mode==='matrix')){
      const full=['matrix','tunnel','terrain','wave'].includes(mode);
      const area=full?h*.69:Math.min(h*.18,grid.length*22);
      const top=full?h*.15:mode==='radial'?h*.5-area*.5:h*.75-area*.5;
      const alpha=mode==='matrix'?.99:full?.63:.92;
      drawGrid(c,grid,w,area,gradient(c,w,o.colors),alpha,top,.98,o.charset==='custom');
    }
  }
  c.restore();
  return mini?'':grid.map(row=>row.join('')).join('\n');
}
