const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),assert=require('node:assert/strict');
global.document={createElement:()=>createCanvas(10,10)};
eval(fs.readFileSync('modes.js','utf8')+fs.readFileSync('render.js','utf8')+`
const extra=new ExtraModes(),flow=new FlowField(),s=previewData();
let tests=0;
for(const [w,h] of [[330,260],[910,500]]){
 const cv=createCanvas(w,h),c=cv.getContext('2d');
 for(const mode in modes){
  for(const [charset,density,preview] of [['braille',76,true],['ascii',16,false],['blocks',180,false]]){
    const o={colors:palettes.Aurora,charset,mirror:true,glow:true,peak:true,density,glyphs:true,particles:true,preview,t:0,angle:0,advance:false};
    const render=()=>scene(c,w,h,mode,s,o,extra,flow);
    const text=render();
    assert(text.trim().length>0,mode);
    assert(!text.includes('undefined'),mode);
    const px=Buffer.from(c.getImageData(0,0,w,h).data);
    assert.equal(render(),text);
    assert(px.equals(Buffer.from(c.getImageData(0,0,w,h).data)),mode+' unstable while paused');
    if(mode==='bars')assert.equal(text.length,2*density);
    tests++;
  }
 }
}
console.log(tests+' mode/size/charset cases stable, with non-empty Unicode');
`);
