const dialog=$('dialog');
function openPanel(id,title){
  for(const part of dialog.querySelectorAll('section'))part.hidden=part.id!==id+'Panel';
  $('modalTitle').textContent=title;
  if(!dialog.open)dialog.showModal();
}
function closePanel(){if(dialog.open)dialog.close()}
$('close').onclick=closePanel;
dialog.addEventListener('click',ev=>{
  if(ev.target!==dialog)return;
  const b=dialog.getBoundingClientRect();
  if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)closePanel();
});
dialog.onclose=()=>{$('reviewClip').pause();if($('toast').parentElement===dialog)document.body.append($('toast'))};
$('keysBtn').onclick=()=>openPanel('key','Using Glyphwave');
$('logBtn').onclick=()=>openPanel('log','Activity log');
$('presetsBtn').onclick=()=>{showPresets();openPanel('save','Saved presets')};
let bank=store.get(bankKey,[]);
if(!Array.isArray(bank))bank=[];
bank=bank.filter(item=>item&&typeof item.name==='string'&&item.data).map(item=>({name:item.name,data:valid(item.data)}));
function showPresets(){
  const list=$('savedList');list.replaceChildren();
  if(!bank.length)list.append(make('p','','Save your current controls here, or transfer them as a JSON file.'));
  bank.forEach((item,i)=>{
    const row=make('div'),btn=make('button','',item.name),del=make('button','icon');
    labelButton(del,'Remove '+item.name);icon(del,'x');
    btn.onclick=()=>{patch(item.data);closePanel();notify('Applied '+item.name)};
    del.onclick=()=>{bank.splice(i,1);store.put(bankKey,bank);showPresets()};
    row.append(btn,del);list.append(row);
  });
}
$('saveForm').onsubmit=ev=>{
  ev.preventDefault();
  const name=$('presetName').value.trim();if(!name)return;
  bank.unshift({name,data:valid(settings)});$('presetName').value='';showPresets();
  if(!store.put(bankKey,bank))notify('Browser storage unavailable. Export JSON to keep this preset.');
};
const tag=type=>'Glyphwave-'+type+'-'+new Date().toISOString().replace(/[:.]/g,'-');
function download(blob,name){
  if(!blob){notify('Export unavailable in this browser.');return}
  const url=URL.createObjectURL(blob),a=make('a');a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  log('Exported '+name);
}
$('exportSettings').onclick=()=>download(new Blob([JSON.stringify({app:'Glyphwave',version:2,settings},null,2)],{type:'application/json'}),tag('preset')+'.json');
$('importSettings').onclick=()=>$('configFile').click();
$('configFile').onchange=async ev=>{
  const f=ev.target.files[0];ev.target.value='';if(!f)return;
  try{
    if(f.size>65536)throw Error();
    const v=JSON.parse(await f.text()),data=v?.settings??v;
    if(!data||typeof data.mode!=='string'||!Object.hasOwn(modes,data.mode))throw Error();
    patch(valid(data));closePanel();notify('Preset imported. Use Saved to name it.');
  }catch{notify('Choose a valid Glyphwave preset under 64 KB.')}
};
function savePNG(){closePanel();canvas.toBlob(blob=>download(blob,tag(settings.mode)+'.png'),'image/png')}
$('camera').onclick=$('snapshotBtn').onclick=savePNG;
$('exportTextBtn').onclick=()=>{
  const text=lastText;download(new Blob([text],{type:'text/plain;charset=utf-8'}),tag('unicode')+'.txt');closePanel();
};
$('viewText').onclick=()=>{
  openPanel('text','Current Unicode frame');$('copyHint').textContent='Snapshot of the Unicode layer. Select the text to copy it.';
  $('copyArea').value=lastText;$('copyArea').scrollLeft=0;
};
$('copyTextBtn').onclick=async()=>{
  const text=lastText;
  try{await navigator.clipboard.writeText(text);closePanel();notify('Unicode frame copied')}
  catch{openPanel('text','Copy Unicode');$('copyHint').textContent='Clipboard access is unavailable. Copy the selected text directly.';$('copyArea').value=text;$('copyArea').select()}
};
let recording=null,clipURL=null;
const canRecord=!!(canvas.captureStream&&window.MediaRecorder);
function exportMenu(){
  const allowed=canRecord&&!recording&&!micPending;
  $('recordBtn').disabled=!allowed;
  $('includeAudio').disabled=!!mic||!canRecord||!!recording;
  $('includeAudio').checked=!mic;
  $('recordInfo').textContent=!canRecord?'Recording is unavailable in this browser.':recording?'A recording is already in progress.':mic?'Silent video only. Microphone sound is excluded.':micPending?'Complete the microphone request first.':'Up to 3 minutes. Playback starts automatically. Stay on this tab and pause or press Stop to finish. The speaker volume and mute controls do not affect the recording.';
  openPanel('export','Export');
}
$('exportBtn').onclick=exportMenu;
$('reviewClip').onplay=()=>{if(!mic)player.pause()};
$('lastClip').onclick=()=>openPanel('clip','Last recording');
function finishRecording(){
  if(!recording)return;
  if(recording.rec.state!=='inactive')recording.rec.stop();
}
$('rec').onclick=finishRecording;
$('recordBtn').onclick=async()=>{
  if(recording||!canRecord||micPending)return;
  const withSound=$('includeAudio').checked&&!mic;
  closePanel();
  const previous=loadId;
  let stream,dest,timer;
  const release=()=>{
    clearInterval(timer);
    if(dest)try{output.disconnect(dest)}catch{}
    stream?.getTracks().forEach(t=>t.stop());
    $('rec').hidden=true;recording=null;refresh();
  };
  try{
    if(!mic&&player.paused)await play();
    if((!mic&&player.paused)||previous!==loadId||recording||micPending)return;
    if(frozen)$('freezeBtn').click();
    stream=canvas.captureStream(Math.min(settings.fps,30));
    if(withSound&&!mic){
      dest=ac.createMediaStreamDestination();output.connect(dest);stream.addTrack(dest.stream.getAudioTracks()[0]);
    }
    const format=['video/webm;codecs=vp9'+(withSound?',opus':''),'video/webm;codecs=vp8'+(withSound?',opus':''),'video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
    const rec=new MediaRecorder(stream,{...(format?{mimeType:format}:{}),videoBitsPerSecond:6000000});
    const chunks=[];let failed=false;
    rec.ondataavailable=ev=>{if(ev.data.size)chunks.push(ev.data)};
    rec.onerror=()=>{failed=true;notify('Recording interrupted. Check browser support.')};
    rec.onstop=()=>{
      release();
      if(!chunks.length){if(!failed)notify('The recording was empty.');return}
      const type=rec.mimeType||chunks[0].type,ext=type.includes('mp4')?'mp4':'webm';
      if(clipURL)URL.revokeObjectURL(clipURL);
      $('lastClip').hidden=false;clipURL=URL.createObjectURL(new Blob(chunks,{type}));
      $('reviewClip').src=clipURL;$('clipLink').href=clipURL;$('clipLink').download=tag('clip')+'.'+ext;
      $('clipLink').textContent='Save '+ext.toUpperCase();
      openPanel('clip',failed?'Partial recording':'Recording ready');
    };
    rec.start(1000);
    const start=performance.now();recording={rec};$('timer').textContent='0:00';$('rec').hidden=false;
    timer=setInterval(()=>{
      const elapsed=(performance.now()-start)/1000;
      $('timer').textContent=clock(elapsed);if(elapsed>=180)finishRecording();
    },300);
  }catch(err){release();notify('Recording unavailable. '+err.message)}
};
const stage=$('stagePanel');let cleanTimer;
function reveal(){
  stage.classList.remove('clean');clearTimeout(cleanTimer);
  if(full())cleanTimer=setTimeout(()=>{if(full()&&!recording&&!stage.matches(':focus-within'))stage.classList.add('clean')},2300);
}
function fullChanged(){
  reveal();icon($('fullscreenBtn'),full()?'contract':'expand');
  labelButton($('fullscreenBtn'),full()?'Exit fullscreen (F)':'Fullscreen (F)');refresh();
}
async function toggleFullscreen(){
  if(document.fullscreenElement){await document.exitFullscreen();return}
  if(stage.classList.contains('full')){stage.classList.remove('full');fullChanged();return}
  try{await stage.requestFullscreen()}catch{stage.classList.add('full');fullChanged()}
  $('fullscreenBtn').blur();reveal();
}
stage.addEventListener('pointermove',reveal);stage.addEventListener('pointerdown',reveal);
document.addEventListener('fullscreenchange',fullChanged);$('fullscreenBtn').onclick=toggleFullscreen;
const keys=[
  ['Space','Play / pause',pausePlay],['M','Next mode',cycleMode],['T','Toggle theme',()=>$('themeBtn').click()],
  ['F','Fullscreen',toggleFullscreen],['O','Open audio',()=>pickFiles()],['V','Freeze visuals',()=>$('freezeBtn').click()],
  ['S','Save PNG',savePNG],['L','Loop track',()=>$('repeat').click()],['R','Shuffle style',shuffle],['?','Show help',()=>$('keysBtn').click()]
];
for(const [k,name] of keys){const line=make('div');line.append(make('kbd','',k),name);$('keyList').append(line)}
document.addEventListener('keydown',ev=>{
  if(ev.metaKey||ev.ctrlKey||ev.altKey||ev.repeat||dialog.open||ev.target.matches('input,select,textarea,audio,video,[contenteditable]'))return;
  const key=ev.code==='Space'?'Space':ev.key.toUpperCase();
  if(key==='Space'&&ev.target.closest('button,summary,a')&&ev.target.matches(':focus-visible'))return;
  if(full()&&ev.key==='Escape'&&stage.classList.contains('full')){toggleFullscreen();return}
  const action=keys.find(([k])=>k===key);
  if(action){ev.preventDefault();action[2]()}
});
function start(){
  createChoices();drawCover();initDemo();
  $('nativeSlot').append(player);
  player.hidden=false;player.controls=true;syncVolume();
  syncControls();loadTrack(demo,false);
  const onResize=()=>{refresh();drawSeek()};
  if(typeof ResizeObserver!=='undefined'){
    const observer=new ResizeObserver(onResize);observer.observe($('canvasWrap'));observer.observe($('scrubber'));
  }
  window.addEventListener('resize',onResize);
  document.fonts?.ready.then(onResize);
  log('Ready. Files and microphone input stay in this browser.');
}
document.addEventListener('DOMContentLoaded',start,{once:true});
