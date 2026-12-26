// Only the media element reaches the speakers. Each input has its own analyser.
const player=$('audio'),canvas=$('canvas'),ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
const engine=new SignalEngine(),extra=new ExtraModes(),flow=new FlowField(),sample=previewData();
const demo={name:'Luminous Drift',wave:{{WAVE}},detail:'Stereo · 48 kHz',demo:true};
let queue=[demo],current=demo,activeURL='',ac,mediaSource,analyser,fileAnalyser,output,monitor;
let mic=null,micSource=null,micAnalyser=null,micPending=false,requestId=0,loadId=0;
let live=false,preview=true,frozen=false,frame=sample,raf=0,dirty=true,visualTime=0,angle=0;
let stallTimer=0;
function cancelTick(){
  if(raf)cancelAnimationFrame(raf);
  clearTimeout(stallTimer);raf=stallTimer=0;
}
// Keep at most one pending render. If a visible window stops receiving
// animation frames, use a timer until the next paint callback arrives.
function scheduleTick(){
  if(raf||document.hidden)return;
  const run=()=>{cancelTick();if(!document.hidden)tick(performance.now())};
  raf=requestAnimationFrame(run);
  const elapsed=lastDraw?performance.now()-lastDraw:0;
  stallTimer=setTimeout(run,Math.max(7,Math.max(1000/30,1000/settings.fps)-elapsed));
}
let lastDraw=0,fpsSince=0,fpsCount=0,readout=0,lastWave=-1,scrubbing=false;
const clock=v=>{const n=Math.max(0,Math.floor(Number.isFinite(v)?v:0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
const visualActive=()=>live&&!frozen&&!document.hidden;
const full=()=>!!document.fullscreenElement||$('stagePanel').classList.contains('full');
function status(text,state=''){
  $('statusText').textContent=text;$('statusDot').className=state;
}
function updateStatus(){
  const running=!player.paused&&!player.ended&&!mic;
  icon($('playPauseBtn'),running?'pause':'play');$('playPauseBtn').dataset.state=running?'pause':'play';
  labelButton($('playPauseBtn'),running?'Pause (Space)':'Play (Space)');
  if(frozen)status('Frozen','off');
  else if(micPending)status('Requesting mic');
  else if(mic)status('Mic live');
  else if(player.error)status('Audio error','error');
  else if(running)status(live?'Playing':'Loading');
  else if(player.ended)status('Ended','off');
  else if(preview)status('Preview');
  else status('Paused','off');
}
function controlsForSource(){
  $('audioSlot').hidden=!!mic;$('micInfo').hidden=!mic;
  $('native').hidden=!!mic;$('micBtn').setAttribute('aria-pressed',!!mic||micPending);
  labelButton($('micBtn'),micPending?'Cancel microphone request':mic?'Stop microphone':'Use microphone');
  $('micBtn').querySelector('span').textContent=micPending?'Cancel':mic?'Mic live':'Microphone';
  $('trackName').textContent=mic?'Microphone':current.name;$('trackName').title=$('trackName').textContent;
  $('detail').textContent=mic?'Local input':current.detail;
  $('demoLabel').hidden=mic||!current.demo;
  $('rate').disabled=$('gain').disabled=!!mic;
  updateStatus();
}
function audioContext(){
  if(!ac){
    const AudioAPI=window.AudioContext||window.webkitAudioContext;
    if(!AudioAPI)throw Error('Web Audio is unavailable in this browser.');
    ac=new AudioAPI();
    mediaSource=ac.createMediaElementSource(player);
    fileAnalyser=ac.createAnalyser();micAnalyser=ac.createAnalyser();
    analyser=fileAnalyser;output=ac.createGain();monitor=ac.createGain();
    mediaSource.connect(fileAnalyser);fileAnalyser.connect(output);output.connect(monitor);monitor.connect(ac.destination);monitor.gain.value=muted?0:level;
    applyAudio();syncControls();
  }
  return ac;
}
function applyAudio(){
  if(ac){
    for(const a of [fileAnalyser,micAnalyser]){
      if(a.fftSize!==2**settings.fftSize)a.fftSize=2**settings.fftSize;
      a.smoothingTimeConstant=settings.smoothing;
    }
    output.gain.setTargetAtTime(settings.gain,ac.currentTime,.012);
  }
  if(player.defaultPlaybackRate!==settings.rate)player.defaultPlaybackRate=settings.rate;
  if(player.playbackRate!==settings.rate)player.playbackRate=settings.rate;
}
function setRun(on){
  live=on;lastDraw=0;fpsCount=0;fpsSince=0;
  if(!on){$('fpsMetric').textContent='—';syncText()}
  updateStatus();refresh();
}
function idle(){
  preview=true;frozen=false;frame=sample;engine.reset();extra.reset();visualTime=0;angle=0;
  $('freezeBtn').setAttribute('aria-pressed','false');labelButton($('freezeBtn'),'Freeze visuals (V)');
  setRun(false);meters(true);
}
function refresh(){
  dirty=true;
  scheduleTick();
}
function meters(force=false){
  const off=preview, s=frame;
  $('rmsMetric').textContent=off?'—':s.rms.toFixed(3);
  $('peakMetric').textContent=(off||!s.peakHz?'—':s.peakHz)+' Hz';
  $('beatMetric').textContent=off?'Waiting':s.flash>.48?'Hit':s.flash>.13?'Decay':'Listening';
  $('pulse').classList.toggle('on',!off&&s.flash>.25);
  $('bpmMetric').textContent=off||!s.bpm?'—':s.bpm;
  if(force||!$('audioPane').hidden)for(const name of ['Bass','Mid','Treble']){
    const val=Math.round(s[name.toLowerCase()]*100);
    $(name).style.width=off?'0':val+'%';$(name).parentNode.nextSibling.textContent=off?'—':val+'%';
  }
}
function tick(now){
  raf=0;
  const playing=visualActive(),dt=lastDraw?Math.min(.1,(now-lastDraw)/1000):0;
  const interval=1000/settings.fps;
  if(playing||dirty){
    if(dirty||!lastDraw||now-lastDraw>=interval-2){
      if(playing){
        visualTime+=dt*settings.speed;
        if(reanalyse){engine.reset();extra.reset();reanalyse=false}
        frame=engine.read(analyser,now,settings.sensitivity,settings.logScale);preview=false;
        if(settings.rotate)angle+=dt*settings.speed*(.12+.17*frame.energy);
        lastDraw=now;
        if(!fpsSince)fpsSince=now;
        if(now-fpsSince>=650){
          $('fpsMetric').textContent=Math.round(fpsCount*1000/(now-fpsSince));
          fpsCount=0;fpsSince=now;
        }
        fpsCount++;
      }
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w&&h){
        const dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(5000000/(w*h)));
        if(!recording&&(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr))){
          canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
        }
        ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
        const o={...settings,colors:currentColors(),t:visualTime,dt,angle,advance:playing,preview};
        const text=scene(ctx,w,h,settings.mode,frame,o,extra,flow);
        lastText=text;syncText();
      }
      if(dirty||now-readout>=90){meters(dirty);readout=now}
      dirty=false;
    }
  }
  if(live&&!mic&&!scrubbing)updateTime();
  if(live&&!frozen)scheduleTick();
}
let lastText='',reanalyse=false;
function syncText(){
  const out=$('visualizer');
  if(out.value!==lastText)out.value=lastText;
}

$('freezeBtn').onclick=()=>{
  frozen=!frozen;
  $('freezeBtn').setAttribute('aria-pressed',frozen);
  labelButton($('freezeBtn'),frozen?'Resume visuals (V)':'Freeze visuals (V)');
  if(frozen)$('fpsMetric').textContent='—';
  lastDraw=fpsSince=fpsCount=0;updateStatus();refresh();
};
let muted=false,level=.8;
function syncVolume(){
  const value=muted?0:level;
  if(monitor)monitor.gain.setTargetAtTime(value,ac.currentTime,.008);
  $('volume').value=value;pct($('volume'));
  icon($('mute'),value?'volume':'muted');labelButton($('mute'),value?'Mute speakers':'Unmute speakers');
}
$('volume').oninput=()=>{if(player.muted||!player.volume){player.muted=false;player.volume=1}muted=false;level=+$('volume').value;syncVolume()};
$('mute').onclick=()=>{if(player.muted||!player.volume){player.muted=false;player.volume=1;muted=false;syncVolume();return}if(!level){level=.8;muted=false}else muted=!muted;syncVolume()};
// The browser's native level is a separate upstream source control.
player.onvolumechange=()=>{
  if(player.muted||!player.volume)notify('Source muted in Audio · Browser audio controls.');
};
$('repeat').onclick=()=>{player.loop=!player.loop;$('repeat').setAttribute('aria-pressed',player.loop)};
function drawSeek(){
  const cv=$('seekWave'),w=cv.clientWidth,h=cv.clientHeight;
  if(!w||!h)return;
  const position=+$('seek').value/Math.max(.01,+$('seek').max);
  const cur=Math.round(w*position);lastWave=cur;
  const px=Math.min(devicePixelRatio||1,2);
  if(cv.width!==Math.round(w*px)||cv.height!==Math.round(h*px)){cv.width=Math.round(w*px);cv.height=Math.round(h*px)}
  const c=cv.getContext('2d');c.setTransform(px,0,0,px,0,0);c.clearRect(0,0,w,h);
  const data=current.wave,light=document.body.classList.contains('light');
  const fg=light?'#00785a':'#82f4cd',bg=light?'#afbbc8':'#535b67';
  if(data){
    const n=Math.max(1,Math.floor(w/3.5)),dx=w/n;
    for(let i=0;i<n;i++){
      const x=i*dx,a=Math.floor(i*data.length/n),b=Math.max(a+1,Math.floor((i+1)*data.length/n));
      let v=0;
      for(let j=a;j<b;j++)v+=data[j];
      const height=Math.max(2,(h-4)*v/(b-a)/255);
      c.fillStyle=x<cur?fg:bg;c.fillRect(x,(h-height)/2,Math.max(1,dx-1.25),height);
    }
  }else{
    c.fillStyle=bg;c.fillRect(0,h/2-2,w,4);
    c.fillStyle=fg;c.fillRect(0,h/2-2,cur,4);
  }
  c.fillStyle=fg;c.fillRect(Math.min(w-2,cur),1,2,h-2);
}
function updateTime(force=false){
  if(scrubbing)return;
  const n=player.currentTime||0;
  const d=Number.isFinite(player.duration)?player.duration:current.demo?32:0;
  const f=$('seek');if(f.disabled===!!d)f.disabled=!d;if(+f.max!==(d||1))f.max=d||1;f.value=n;
  const text=clock(n);
  if(force||$('elapsed').textContent!==text){
    $('elapsed').textContent=text;
    $('duration').textContent=d?clock(Math.round(d)):'—:—';
    f.setAttribute('aria-valuetext',text+' of '+$('duration').textContent);
  }
  if(force||Math.round(n/f.max*$('seekWave').clientWidth)!==lastWave)drawSeek();
}
$('seek').oninput=()=>{scrubbing=true;$('elapsed').textContent=clock(+$('seek').value);drawSeek()};
$('seek').onchange=()=>{
  const n=+$('seek').value;scrubbing=false;
  if(Number.isFinite(player.duration))player.currentTime=n;updateTime(true);
};
$('seek').onpointercancel=()=>{scrubbing=false;updateTime(true)};
$('seek').onblur=()=>{if(scrubbing)$('seek').onchange()};
function drawCover(){
  const c=$('cover').getContext('2d'),g=c.createLinearGradient(0,0,112,112);
  g.addColorStop(0,'#59edcb');g.addColorStop(.68,'#093136');g.addColorStop(1,'#071222');c.fillStyle=g;c.fillRect(0,0,112,112);
  c.lineWidth=1.45;
  for(let j=0;j<42;j++){
    c.beginPath();c.strokeStyle=j<17?'#07161d':'#76fbd4';
    for(let i=-2;i<115;i+=2){
      const y=2.7*j+29*Math.sin(i*.036+j*.042-1.3)+12*Math.sin(i*.063+j*.08);
      c.lineTo(i,y);
    }
    c.stroke();
  }
}
async function analyseFile(item,id){
  // Large or long files stay streamed to avoid holding an unbounded decoded buffer.
  if(item.demo||item.wave||item.file.size>25e6||!Number.isFinite(player.duration)||player.duration>480)return;
  try{
    const raw=await item.file.arrayBuffer();
    if(id!==loadId)return;
    const ctx=new OfflineAudioContext(1,1,12000);
    const b=await ctx.decodeAudioData(raw);
    if(id!==loadId)return;
    const n=640,part=b.length/n,rms=new Float32Array(n);
    for(let ch=0;ch<b.numberOfChannels;ch++){
      const data=b.getChannelData(ch);
      for(let i=0;i<data.length;i+=4)rms[Math.min(n-1,Math.floor(i/part))]+=data[i]*data[i];
    }
    const max=Math.max(1e-10,...rms);
    item.wave=Uint8Array.from(rms,v=>Math.sqrt(v/max)*255);
    drawSeek();
  }catch{log('Waveform unavailable. Using the seek bar.')}
}
function initDemo(){
  const raw=atob($('demoAudio').textContent.trim());
  demo.file=new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:'audio/mpeg'});
}
function releaseMic(){
  requestId++;micPending=false;
  if(micSource){micSource.disconnect();micSource=null}
  if(mic){const old=mic;mic=null;old.getTracks().forEach(t=>t.stop())}
  analyser=fileAnalyser;
}
function stop(){
  finishRecording();releaseMic();player.pause();
  if(player.readyState&&player.currentTime)player.currentTime=0;
  scrubbing=false;idle();controlsForSource();updateTime(true);log('Stopped');
}
function loadTrack(item,autoplay=true){
  finishRecording();releaseMic();loadId++;scrubbing=false;
  player.pause();current=item;
  if(activeURL)URL.revokeObjectURL(activeURL);
  activeURL=URL.createObjectURL(item.file);player.src=activeURL;
  player.load();applyAudio();
  idle();controlsForSource();updateTime(true);log('Loaded '+item.name);
  if(autoplay)play();
}
async function play(){
  if(mic||micPending)return;
  const id=loadId;
  try{
    const context=audioContext();
    await Promise.all([context.resume(),player.play()]);
  }catch(err){
    if(id!==loadId||err.name==='AbortError')return;
    player.pause();
    if(!player.error)notify(err.name==='NotAllowedError'?'Press play to enable audio.':err.message);
  }
}
function pausePlay(){if(mic||micPending)return;if(player.paused)play();else player.pause()}
$('playPauseBtn').onclick=pausePlay;$('stopBtn').onclick=stop;
player.onplay=()=>{
  if(mic||micPending){player.pause();return}
  try{audioContext().resume().catch(err=>notify(err.message))}
  catch(err){player.pause();notify(err.message);return}
  updateStatus();
};
player.onplaying=()=>{if(!mic&&!player.paused)setRun(true)};
player.onpause=()=>{if(!mic&&player.paused){setRun(false);if(recording)finishRecording()}};
player.onwaiting=()=>{if(!mic)setRun(false)};
player.ontimeupdate=()=>{if(!mic)updateTime()};
player.ondurationchange=()=>updateTime(true);
player.onseeking=()=>{if(!mic)reanalyse=true};
player.onratechange=()=>{if(player.playbackRate!==settings.rate&&player.readyState>0){settings.rate=player.playbackRate;syncControls()}};
player.onloadedmetadata=()=>{
  if(!current.demo){current.detail=current.ext+' · '+clock(Math.round(player.duration))+' · '+(current.file.size/1e6).toFixed(1)+' MB'}
  controlsForSource();updateTime(true);analyseFile(current,loadId);
};
player.onended=()=>{
  if(mic||!player.ended)return;
  finishRecording();const next=queue[queue.indexOf(current)+1];
  if(next)loadTrack(next);else setRun(false);
};
player.onerror=()=>{
  if(!player.error||mic)return;
  finishRecording();setRun(false);notify('Could not decode '+current.name+'. Choose a supported MP3, WAV, OGG, M4A or FLAC file.');
};
async function useMic(){
  if(micPending||mic){stop();return}
  if(!navigator.mediaDevices?.getUserMedia){notify('Microphone unavailable. Use HTTPS or localhost and allow microphone access.');return}
  finishRecording();player.pause();micPending=true;
  const id=++requestId;controlsForSource();
  try{
    const context=audioContext();
    await context.resume();if(id!==requestId)return;
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    if(id!==requestId){stream.getTracks().forEach(t=>t.stop());return}
    mic=stream;micPending=false;
    micSource=context.createMediaStreamSource(stream);analyser=micAnalyser;
    micSource.connect(analyser); // No destination or media recorder on this branch.
    stream.getAudioTracks()[0].onended=()=>{if(mic===stream){stop();notify('Microphone disconnected.')}};
    idle();controlsForSource();setRun(true);log('Microphone connected, monitoring off');
  }catch(err){
    if(id!==requestId)return;
    releaseMic();controlsForSource();
    notify(err.name==='NotAllowedError'?'Microphone permission denied. You can still play local files.':'Microphone unavailable. '+err.message);
  }
}
$('micBtn').onclick=useMic;$('micStop').onclick=stop;
let appendFiles=false;
function pickFiles(append=false){appendFiles=append;$('audioInput').click()}
$('openBtn').onclick=()=>pickFiles();
$('appendBtn').onclick=()=>pickFiles(true);
function addFiles(files,append=false){
  const items=Array.from(files).filter(f=>f.type.startsWith('audio/')||/\.(wav|mp3|m4a|flac|ogg|oga|aac|opus|webm|aiff?|weba)$/i.test(f.name))
    .map(file=>({file,name:file.name,ext:(file.name.split('.').pop()||'Audio').toUpperCase().slice(0,8),detail:'Local file'}));
  if(!items.length){notify('Choose an audio file supported by your browser.');return}
  queue=append?[...queue,...items]:items;
  if(append){showQueue();notify('Added '+items.length+' to queue')}
  else{closePanel();loadTrack(items[0])}
}
$('audioInput').onchange=ev=>{if(ev.target.files.length)addFiles(ev.target.files,appendFiles);ev.target.value=''};
function showQueue(){
  const list=$('queueList');list.replaceChildren();
  queue.forEach((item,index)=>{
    const row=make('div'),btn=make('button',item===current?'active':'',(index+1)+'. '+item.name);
    btn.onclick=()=>{closePanel();loadTrack(item)};
    row.append(btn);
    if(item!==current){
      const del=make('button','icon');icon(del,'x');labelButton(del,'Remove '+item.name);
      del.onclick=()=>{queue.splice(index,1);showQueue()};row.append(del);
    }
    list.append(row);
  });
  if(queue.some(item=>!item.demo)){
    const clear=make('button','','Clear queue and return to demo');
    clear.onclick=()=>{queue=[demo];closePanel();loadTrack(demo,false)};
    list.append(clear);
  }
  
  if(!$('dialog').open)openPanel('list','Play queue');
}
$('queueBtn').onclick=showQueue;
window.addEventListener('dragover',ev=>{
  if(Array.from(ev.dataTransfer.types).includes('Files')){ev.preventDefault();$('dropOverlay').hidden=false}
});
window.addEventListener('dragleave',ev=>{if(!ev.relatedTarget)$('dropOverlay').hidden=true});
window.addEventListener('drop',ev=>{ev.preventDefault();$('dropOverlay').hidden=true;addFiles(ev.dataTransfer.files)});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelTick();lastDraw=fpsSince=fpsCount=0;if(recording)finishRecording()}
  else refresh();
});
window.addEventListener('pagehide',ev=>{stop();if(!ev.persisted){if(clipURL)URL.revokeObjectURL(clipURL);if(activeURL)URL.revokeObjectURL(activeURL)}});
