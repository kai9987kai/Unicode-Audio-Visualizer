const $=id=>document.getElementById(id);
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
const icons={
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M16.3 12a4.3 4.3 0 1 1-8.6 0 4.3 4.3 0 1 1 8.6 0',
 moon:'M20.8 14.2A9 9 0 0 1 9.8 3.1a9.2 9.2 0 1 0 11 11.1Z',
 keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 upload:'M12 16V3M7 8l5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 chevron:'M6 9l6 6 6-6',check:'M5 12l4 4L19 6',x:'M6 6l12 12M6 18 18 6',plus:'M12 5v14M5 12h14',
 snow:'M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3.4 7l17.2 10M3.4 17l17.2-10M7 6l1 4-4 1M20 13l-4 1 1 4M17 6l-1 4 4 1M4 13l4 1-1 4',
 camera:'M4 6h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 expand:'M3 9V4q0-1 1-1h5m6 0h5q1 0 1 1v5m0 6v5q0 1-1 1h-5M9 21H4q-1 0-1-1v-5',
 contract:'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',activity:'M2 12h4l3-9 5 18 3-9h5',
 levels:'M4 17v-6m4 6V6m4 11V3m4 14V9m4 8v-4',pulse:'M20 12c4-8-5-11-8-5-3-6-12-3-8 5l8 9zM3 13h6l2-3 2 5 2-2h6',
 list:'M3 6h12M3 12h10M3 18h8M18 17V5l4 1M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6',
 play:'M6 4.5q0-2 1.8-.85l12 7.3q1.55 1.05 0 2.1l-12 7.3Q6 21.5 6 19.5Z',
 pause:'M6 4h4v16H6zM14 4h4v16h-4z',stop:'M5 5h14v14H5z',
 loop:'M17 2l4 4-4 4m4-4H7a4 4 0 0 0-4 4v2m4 10-4-4 4-4m-4 4h14a4 4 0 0 0 4-4v-2',
 volume:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q6 7 0 14',muted:'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5',
 layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 leaf:'M4 20l11-11M6 18C0 6 14 6 20 3q2 21-14 15Z',bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
 terminal:'M4 5l7 7-7 7M12 19h8',film:'M3 4h18v16H3ZM7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4',
 bookmark:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',aperture:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 sparkle:'M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6M16 5h6',
 tune:'M4 4v7m0 4v5m8-16v2m0 4v10m8-16v9m0 4v3M2 11h4v4H2zM10 6h4v4h-4zM18 13h4v4h-4z',
 shuffle:'M3 6h2c7 0 7 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 5-3h2m-3-3 3 3-3 3',
 reset:'M4 5v6h6M4 11a8.5 8.5 0 1 1 1 6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
 copy:'M9 9h12v12H9zM15 5V3H3v12h2',text:'M5 3h10l4 4v14H5zM9 11h6m-6 4h6',
 record:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
};
function icon(el,key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','ic');svg.setAttribute('aria-hidden','true');
  p.setAttribute('d',icons[key]);
  if(['play','pause','stop'].includes(key))p.setAttribute('fill','currentColor');
  svg.append(p);el.querySelector(':scope > svg')?.remove();el.prepend(svg);
}
document.querySelectorAll('[data-i]').forEach(el=>icon(el,el.dataset.i));
function labelButton(el,title){el.title=title;el.setAttribute('aria-label',title)}
function log(message){
  $('log').prepend(make('div','',new Date().toLocaleTimeString()+'  '+message));
  if($('log').childElementCount>80)$('log').lastElementChild.remove();
}
let toastTime;
function notify(message){
  log(message);clearTimeout(toastTime);const el=$('toast');
  ($('dialog').open?$('dialog'):full()?$('stagePanel'):document.body).append(el);
  el.textContent=message;el.hidden=false;toastTime=setTimeout(()=>{el.hidden=true},3200);
}
const store={
 get(key,def){try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}},
 put(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults={mode:'flow',palette:'Aurora',charset:'braille',custom:'·+✦✹',colors:palettes.Aurora,density:76,
 mirror:true,glow:true,peak:true,rotate:!reduced,particles:true,glyphs:true,speed:reduced?0:1,
 fps:reduced?24:60,fftSize:11,smoothing:.82,gain:1,sensitivity:1.25,logScale:true,rate:1};
const presets={
 Calm:{mode:'wave',charset:'wave',palette:'Glacier',smoothing:.92,density:72,sensitivity:1.55,glow:true,mirror:true,gain:.85,speed:.5},
 Club:{mode:'radial',charset:'blocks',palette:'Orchid',smoothing:.66,density:104,sensitivity:1.12,glow:true,mirror:true,gain:1,speed:1.25},
 Terminal:{mode:'matrix',charset:'ascii',palette:'Citrus',smoothing:.78,density:82,sensitivity:1.32,glow:false,mirror:false,gain:.9,speed:1},
 Cinema:{mode:'spectrogram',charset:'braille',palette:'Aurora',smoothing:.86,density:120,sensitivity:1.22,glow:true,mirror:true,gain:1,speed:.75}
};
const specs={
 density:['Glyph density',16,180,1,String],
 speed:['Animation speed',0,3,.05,v=>v.toFixed(2)+'×'],
 fps:['Frame limit',12,60,1,v=>v+' fps'],
 mirror:['Mirror output'],glow:['Canvas glow'],peak:['Peak hold'],rotate:['Auto rotate'],particles:['Particles'],glyphs:['Show Unicode'],
 fftSize:['FFT size',5,13,1,v=>String(2**v)],
 smoothing:['Smoothing',0,.95,.01,v=>v.toFixed(2)],
 gain:['Output gain',0,2,.01,v=>v.toFixed(2)+'×','High gain can clip. Does not affect analysis.'],
 sensitivity:['Beat threshold',.9,2.2,.01,v=>v.toFixed(2),'Lower for greater sensitivity.'],
 rate:['Playback speed',.5,2,.05,v=>v.toFixed(2)+'×'],
 logScale:['Log frequency scale']
};
const effects=['speed','fps','mirror','glow','peak','rotate','particles','glyphs'];
const audioKeys=['fftSize','smoothing','gain','sensitivity','rate','logScale'];
const fields={};
function field(key,parent){
  const [name,min,max,step,format,help]=specs[key],el=make('input'),label=make('label','',name);
  fields[key]=el;
  if(min===undefined){
    el.id=key+'Toggle';el.type='checkbox';label.className='switch';label.append(el);$(parent).append(label);
  }else{
    Object.assign(el,{id:key,type:'range',min,max,step});
    const item=make('div'),row=make('div','row'),out=make('output');
    out.id=({fftSize:'fft',smoothing:'smooth'}[key]||key)+'Label';
    out.setAttribute('for',key);row.append(label,out);item.append(row,el);el.out=out;
    if(help)item.append(make('p','hint',help));
    $(parent).append(item);
  }
  label.htmlFor=el.id;
  el.oninput=()=>patch({[key]:el.type==='range'?+el.value:el.checked});
}
function valid(v){
  const ret={...defaults};
  if(!v||typeof v!=='object'||Array.isArray(v))return ret;
  for(const key of Object.keys(defaults)){
    const value=v[key];
    if(typeof value!==typeof ret[key])continue;
    if(typeof value==='boolean')ret[key]=value;
    if(typeof value==='number'&&Number.isFinite(value)){
      const [,min,max,step]=specs[key];
      ret[key]=+clamp(Math.round(value/step)*step,min,max).toFixed(3);
    }
  }
  for(const [k,dict] of [['mode',modes],['palette',palettes],['charset',sets]]){
    if(typeof v[k]==='string'&&(Object.hasOwn(dict,v[k])||(k!=='mode'&&v[k]==='custom')))ret[k]=v[k];
  }
  if(typeof v.custom==='string')ret.custom=Array.from(v.custom.replace(/[\x00-\x1f\x7f]/g,'')).slice(0,64).join('');
  if(Array.isArray(v.colors)&&v.colors.length===4&&v.colors.every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)))ret.colors=v.colors.slice();
  return ret;
}
const settingsKey='glyphwave.v2',bankKey='glyphwave.presets';
let settings=valid(store.get(settingsKey,store.get('unicodeVisualizerPreset',{}))),selected='';
const currentColors=()=>palettes[settings.palette]||settings.colors;
let theme=store.get('glyphwave.theme','');
if(!theme)try{theme=localStorage.getItem('unicodeVisualizerTheme')}catch{}
function setTheme(light){
  document.body.classList.toggle('light',light);icon($('themeBtn'),light?'moon':'sun');
  store.put('glyphwave.theme',light?'light':'dark');
}
setTheme(theme==='light');
$('themeBtn').onclick=()=>{setTheme(!document.body.classList.contains('light'));drawSeek()};
const tabs=Array.from(document.querySelectorAll('.tabs button'));
function selectTab(target){
  for(const el of tabs){
    const active=el===target;el.setAttribute('aria-selected',active);
    el.tabIndex=active?0:-1;$(el.getAttribute('aria-controls')).hidden=!active;
  }
}
tabs.forEach((el,i)=>{
  el.onclick=()=>{selectTab(el);refresh()};
  el.onkeydown=ev=>{
    const d={ArrowLeft:-1,ArrowRight:1,Home:-i,End:2-i}[ev.key];
    if(d===undefined)return;
    ev.preventDefault();const target=tabs[(i+3+d)%3];target.click();target.focus();
  };
});
selectTab(tabs[0]);
field('density','densityField');effects.forEach(key=>field(key,'effects'));audioKeys.forEach(key=>field(key,'audioSettings'));
for(const name of ['Bass','Mid','Treble']){
  const row=make('div','bar'),fill=make('i'),meter=make('div');
  fill.id=name;meter.append(fill);row.append(make('span','',name),meter,make('b','','—'));$('bands').append(row);
}
function pct(el){el.style.setProperty('--fill',100*(+el.value-+el.min)/(+el.max-+el.min)+'%')}
function syncControls(){
  for(const [key,el] of Object.entries(fields)){
    if(el.type==='checkbox')el.checked=settings[key];
    else{el.value=settings[key];pct(el);el.out.textContent=specs[key][4](settings[key]);el.setAttribute('aria-valuetext',el.out.textContent)}
  }
  $('modeSelect').value=settings.mode;$('charsetSelect').value=settings.charset;
  $('sample').textContent=glyphSet(settings).slice(1,11).join('');
  $('customGroup').hidden=settings.charset!=='custom';
  if($('custom')!==document.activeElement)$('custom').value=settings.custom;
  $('paletteName').textContent=settings.palette==='custom'?'Custom':settings.palette;
  $('canvas').setAttribute('aria-label',(longNames[settings.mode]||modes[settings.mode])+' visualizer, '+settings.charset+' glyphs');
  for(const el of document.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',el.dataset.mode===settings.mode);
  for(const el of document.querySelectorAll('[data-palette]'))el.setAttribute('aria-pressed',el.dataset.palette===settings.palette);
  for(const name of Object.keys(presets))$('preset'+name).setAttribute('aria-pressed',selected===name);
  $('resolution').textContent=ac?(ac.sampleRate/1000)+' kHz · '+(ac.sampleRate/2**settings.fftSize).toFixed(1)+' Hz per FFT bin':'Start playback for live measurements.';
}
function patch(values,preset=''){
  const old=settings;
  settings=valid({...settings,...values});selected=preset;
  if(old.logScale!==settings.logScale||old.fftSize!==settings.fftSize){reanalyse=true}
  syncControls();applyAudio();refresh();store.put(settingsKey,settings);
}
function chooseMode(mode){patch({mode});log('Mode · '+modes[mode])}
function cycleMode(){const items=Object.keys(modes);chooseMode(items[(items.indexOf(settings.mode)+1)%items.length])}
$('modeSelect').onchange=ev=>chooseMode(ev.target.value);
$('charsetSelect').onchange=ev=>patch({charset:ev.target.value});
$('custom').oninput=ev=>patch({custom:ev.target.value});
$('custom').onblur=()=>{$('custom').value=settings.custom};
for(const name of Object.keys(presets))$('preset'+name).onclick=()=>{patch({...presets[name],glyphs:true},name);log('Preset · '+name)};
function resetGroup(keys){patch(Object.fromEntries(keys.map(k=>[k,defaults[k]])));notify('Settings reset')}
$('resetFx').onclick=()=>resetGroup(effects);$('resetAudio').onclick=()=>resetGroup(audioKeys);
$('resetAll').onclick=()=>resetGroup(Object.keys(defaults));
function shuffle(){
  const pick=(obj,current)=>{const keys=Object.keys(obj).filter(k=>k!==current);return keys[Math.floor(Math.random()*keys.length)]};
  patch({mode:pick(modes,settings.mode),palette:pick(palettes,settings.palette),charset:pick(sets,settings.charset),glyphs:true});
}
$('randomBtn').onclick=shuffle;
function createChoices(){
  const themeOrder=['Aurora','Glacier','Aurora','Orchid','Aurora','Sunset','Glacier','Orchid'];
  Object.keys(modes).forEach((mode,i)=>{
    const tile=make('button','tile'),thumb=make('canvas');
    tile.dataset.mode=mode;tile.onclick=()=>chooseMode(mode);
    labelButton(tile,longNames[mode]||modes[mode]);
    $('modeSelect').add(new Option(longNames[mode]||modes[mode],mode));
    const tick=make('i');icon(tick,'check');
    tile.append(thumb,make('span','',modes[mode]),tick);$('tiles').append(tile);
    thumb.width=320;thumb.height=164;
    const c=thumb.getContext('2d'),o={...defaults,mode,colors:palettes[themeOrder[i]],t:0,angle:0,dt:0,preview:true,charset:'ascii',density:32,mirror:false};
    c.scale(2,2);c.translate(0,-1);
    if(mode==='matrix')o.colors=['#baffcf','#59fec4','#38dba8','#65fabb'];
    scene(c,160,65,mode,previewData(),o,new ExtraModes(),new FlowField(),true);
  });
  for(const name of [...Object.keys(palettes),'custom']){
    const btn=make('button','swatch');btn.dataset.palette=name;
    labelButton(btn,name==='custom'?'Custom colours':name);
    if(name==='custom'){
      btn.id='customSwatch';icon(btn,'plus');
      btn.onclick=()=>{[...$('wells').children].forEach((v,i)=>v.value=currentColors()[i]);openPanel('color','Custom palette')};
    }else{
      btn.style.background='linear-gradient(130deg,'+palettes[name].join(',')+')';btn.onclick=()=>patch({palette:name});
    }
    $('palettes').append(btn);
  }
  for(let i=1;i<=4;i++){const input=make('input');input.type='color';input.setAttribute('aria-label','Colour '+i);$('wells').append(input)}
}
$('setColors').onclick=()=>{patch({palette:'custom',colors:[...$('wells').children].map(el=>el.value)});closePanel()};
