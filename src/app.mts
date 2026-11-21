import { createWave } from './wave.mts';
import { openRecordings, write, getChunk, listRecordings, writeCaption, getCaption, countCaptions } from './storage.mts';
import { localEngine, localOptions, startCaptions, type LocalSpeechStatus } from './captions.mts';
import { captionLine, createMirror } from './checkpoint.mts';
import { SLICE_MS, MAX_PENDING_BYTES, MAX_PENDING_CHUNKS, MAX_BLOB_EXPORT, FORMAT_OPTIONS, extension, timecode, byteLabel } from './format.mts';

import type {CaptionUpdate,FilePickers,Recording,Run} from './types.mts';

// Narrow HTML nodes once on startup. / 시작할 때 DOM 타입을 한 번만 확인한다.
function node<T extends HTMLElement>(id:string,Class:new()=>T):T {
  const element=document.getElementById(id);
  if(!(element instanceof Class))throw new Error('Unexpected element: '+id);
  return element;
}
const button=(id:string)=>node(id,HTMLButtonElement);
const element=(id:string)=>node(id,HTMLElement);
const $={
  message:element('message'),timer:node('timer',HTMLTimeElement),wave:node('wave',HTMLCanvasElement),
  state:element('state'),amount:element('amount'),record:button('record'),'record-label':element('record-label'),
  pause:button('pause'),download:button('download'),files:element('files'),saved:node('saved',HTMLSelectElement),
  caption:element('caption'),speech:button('speech'),folder:button('folder'),'setup-note':element('setup-note'),
  'text-download':button('text-download'),
};
const pickers=window as Window&FilePickers;
const errorName=(error:unknown)=>error instanceof Error||error instanceof DOMException?error.name:'';

const animate=createWave($.wave);
let db:IDBDatabase|null=null;
function database():IDBDatabase {
  if(!db)throw new Error('Recording database unavailable');
  return db;
}
let active:Run|null=null, selected:Recording|null=null, library:Recording[]=[];
let exporting=false,tick=0,objectUrl:string|null=null;
let folder:FileSystemDirectoryHandle|null=null,speechStatus:LocalSpeechStatus|'checking'='checking';
let captionCount=0,captionTimer=0,preparing=false;
const Speech=localEngine();
const note=(text:string)=>{$['setup-note'].textContent=text;};
const dateLabel=new Intl.DateTimeFormat('ko-KR',{dateStyle:'short',timeStyle:'short'});
const phaseLabel={starting:'준비 중', idle:'대기 중', opening:'권한 요청', recording:'녹음 중', paused:'일시 정지', saving:'저장 중', ready:'녹음 완료', failed:'확인 필요'};
function duration(run:Run){
  return run.seconds+(run.clock===null?0:(performance.now()-run.clock)/1000);
}
function updateClock(){
  const n=Math.floor(active?duration(active):selected?.seconds||0);
  const label=timecode(n);
  if($.timer.textContent!==label){$.timer.textContent=label;$.timer.dateTime='PT'+n+'S';}
}
// Repaint the stopwatch at the next displayed second, not via a 400 ms poll.
// 숨긴 탭 및 일시 정지에서는 화면 타이머 작업을 예약하지 않는다.
function scheduleClock():void {
  clearTimeout(tick);
  updateClock();
  if(!active||active.clock===null||active.stopping||document.hidden)return;
  const ms=duration(active)*1000;
  tick=setTimeout(scheduleClock,Math.max(16,Math.ceil(1000-ms%1000)));
}
document.addEventListener('visibilitychange',scheduleClock);
function ui(next:keyof typeof phaseLabel,message:string){
  $.message.textContent=message;
  $.state.textContent=phaseLabel[next];
  const live=next==='recording'||next==='paused';
  $['record-label'].textContent=live?'녹음 끝내기':'녹음 시작';
  $.record.disabled=!db||exporting||['starting','opening','saving'].includes(next);
  $.pause.hidden=!live;
  $.folder.disabled=!!active||exporting||next==='opening';
  $.speech.disabled=!!active||preparing||next==='opening';
  $['text-download'].hidden=!selected||!!active||!captionCount;
  $['text-download'].disabled=exporting;
  $.pause.textContent=next==='paused'?'다시 녹음':'일시 정지';
  $.download.hidden=!selected||!!active;
  $.download.disabled=exporting;
  $.files.hidden=!library.length||!!active;
  $.saved.disabled=exporting;
  $.amount.textContent=byteLabel(active?active.saved.bytes:(selected?.bytes||0));
  animate(next==='recording');
  updateClock();
}
async function refresh(id?:string){
  library=await listRecordings(database());
  selected=library.find(item=>item.id===id)||library[0]||null;
  const options=library.map(item=>{
    const label=dateLabel.format(item.started)+' · '+timecode(item.seconds)+(item.complete?'':' · 복구 가능');
    return new Option(label,item.id);
  });
  $.saved.replaceChildren(...options);
  if(selected)$.saved.value=selected.id;
  captionCount=selected?await countCaptions(database(),selected.id):0;
}
function release(run:Run){for(const track of run.stream.getTracks())track.stop();}
function freezeClock(run:Run){run.seconds=duration(run);run.clock=null;}
function end(run:Run,userMessage='녹음을 정리하고 있어요…'){
  if(active!==run||run.stopping)return;
  run.stopping=true;
  showCaption('');
  freezeClock(run);clearTimeout(tick);
  ui('saving',userMessage);
  if(run.recorder.state!=='inactive'){
    try{run.recorder.stop();}catch{void finalize(run);}
  }else void finalize(run);
}
async function finalize(run:Run){
  if(active!==run||run.finished)return;
  run.finished=true;freezeClock(run);clearTimeout(tick);
  await run.speech?.close();
  release(run);
  await Promise.all([run.queue,run.textQueue,run.mirrorReady]);
  if(run.mirror&&!run.mirrorFailed) {
    try{await run.mirror.finish(run.saved.count,run.textCount,!run.failed);}
    catch{mirrorError(run);}
  }
  try{
    const final={...run.saved,seconds:run.failed?run.saved.seconds:run.seconds,complete:!run.failed};
    if(final.count)await write(database(),final);
    await refresh(run.saved.id);
  }catch{run.failed=true;try{await refresh(run.saved.id);}catch{}}
  active=null;
  ui(run.failed?'failed':selected?'ready':'idle',run.failed
    ?'저장이 중단됐어요. 먼저 저장된 부분은 아래 목록에서 확인해 주세요.'
    :run.saved.count?'녹음이 끝났어요.':'저장할 소리가 없어요. 다시 녹음해 주세요.');
}
// 느린 디스크에서는 청크를 계속 쌓지 않고, 저장된 부분을 남긴 채 종료합니다.
// Stop on backpressure instead of accumulating a recording in RAM.
function enqueue(run:Run,blob:Blob){
  if(!blob.size||run.failed)return;
  if(run.pendingBytes+blob.size>MAX_PENDING_BYTES||run.pendingCount>=MAX_PENDING_CHUNKS){
    run.failed=true;end(run,'저장 속도가 느려 녹음을 마무리하고 있어요…');return;
  }
  run.pendingBytes+=blob.size;run.pendingCount++;
  const seconds=duration(run);
  run.queue=run.queue.then(async()=>{
    if(run.writeFailed)return;
    const updated={...run.saved,bytes:run.saved.bytes+blob.size,count:run.saved.count+1,seconds};
    await write(database(),updated,blob);
    run.saved=updated;
    scheduleMirror(run);
    $.amount.textContent=byteLabel(updated.bytes);
  }).catch(()=>{
    run.failed=run.writeFailed=true;end(run,'기기 저장 공간을 확인하고 있어요…');
  }).finally(()=>{run.pendingBytes-=blob.size;run.pendingCount--;});
}
async function start(){
  if(active||!db)return;
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder!=='function'){
    ui('failed','이 브라우저에서는 녹음할 수 없어요. HTTPS에서 최신 브라우저로 열어 주세요.');return;
  }
  ui('opening','마이크 접근을 허용해 주세요.');
  let stream:MediaStream|undefined;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:{ideal:1}},video:false});
    const mimeType=FORMAT_OPTIONS.find(type=>MediaRecorder.isTypeSupported(type));
    const recorder=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),audioBitsPerSecond:64000});
    const saved:Recording={id:crypto.randomUUID(),started:Date.now(),seconds:0,mime:recorder.mimeType||mimeType||'audio/webm',bytes:0,count:0,complete:false};
    const run:Run={saved,recorder,stream,queue:Promise.resolve(),textQueue:Promise.resolve(),textCount:0,textPending:0,pendingBytes:0,pendingCount:0,clock:null,seconds:0,failed:false,writeFailed:false,stopping:false,finished:false};
    if(folder) run.mirrorReady=createMirror(folder,saved,{
      audio:async i=>(await getChunk(database(),saved.id,i))?.blob,
      caption:i=>getCaption(database(),saved.id,i)
    }).then(mirror=>{run.mirror=mirror;scheduleMirror(run);},()=>mirrorError(run));
    recorder.ondataavailable=event=>enqueue(run,event.data);
    recorder.onstop=()=>{if(!run.stopping)end(run);else void finalize(run);};
    recorder.onerror=()=>{run.failed=true;end(run);};
    for(const track of stream.getTracks())track.addEventListener('ended',()=>end(run),{once:true});
    recorder.start(SLICE_MS);
    active=run;run.clock=performance.now();scheduleClock();
    ui('recording','녹음 중입니다…');
    const track=stream.getAudioTracks()[0];
    if(Speech&&speechStatus==='available'&&track){
      try{
        run.speech=startCaptions(Speech,track,{result:value=>captureText(run,value),status:note});
        run.speech.resume();
      }catch{note('실시간 전사를 시작할 수 없어요. 녹음은 계속돼요.');}
    }
  }catch(error){
    stream?.getTracks().forEach(track=>track.stop());
    const message=errorName(error)==='NotAllowedError'?'마이크 권한이 꺼져 있어요. 주소창에서 권한을 허용해 주세요.':errorName(error)==='NotFoundError'?'연결된 마이크가 없어요.':'마이크를 열 수 없어요. 연결이나 다른 앱 사용 여부를 확인해 주세요.';
    ui('failed',message);
  }
}
async function saveFile(){
  if(!selected||active||exporting)return;
  const session=selected,ext=extension(session.mime);
  const stamp=new Date(session.started).toISOString().replace(/[:.]/g,'-');
  const filename='dayreco-'+stamp+'.'+ext;
  exporting=true;ui('saving','녹음 파일을 내보내고 있어요…');
  let stream:FileSystemWritableFileStream|null=null;
  try{
    if(typeof pickers.showSaveFilePicker==='function'){
      const handle=await pickers.showSaveFilePicker({suggestedName:filename});
      stream=await handle.createWritable();
    }else if(session.bytes>MAX_BLOB_EXPORT){
      ui('failed','64 MB를 넘는 녹음은 Chrome이나 Edge에서 파일로 저장해 주세요.');return;
    }
    const parts:Blob[]|null=stream?null:[];
    for(let index=0;index<session.count;index++){
      const item=await getChunk(database(),session.id,index);
      if(!item?.blob)throw new Error('The saved recording has a missing chunk.');
      if(stream)await stream.write(item.blob);else parts?.push(item.blob);
    }
    if(stream){await stream.close();stream=null;}
    else{
      if(objectUrl) URL.revokeObjectURL(objectUrl);
      const url=URL.createObjectURL(new Blob(parts??[],{type:session.mime}));objectUrl=url;
      const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
      setTimeout(()=>{if(objectUrl===url){URL.revokeObjectURL(url);objectUrl=null;}},30000);
    }
    ui('ready',parts?'브라우저에 다운로드를 요청했어요.':'파일 저장을 완료했어요.');
  }catch(error){
    try{await stream?.abort();}catch{}
    ui(errorName(error)==='AbortError'?'ready':'failed',errorName(error)==='AbortError'?'파일 저장을 취소했어요. 녹음은 그대로 남아 있어요.':'파일을 내보내지 못했어요. 녹음은 기기에 남아 있어요.');
  }finally{unlockExports();}
}
function showCaption(text:string,interim=false){
  clearTimeout(captionTimer);
  $.caption.textContent=text;
  $.caption.toggleAttribute('data-interim',interim);
  if(text) captionTimer=setTimeout(()=>{$.caption.textContent='';},interim?4200:4700);
}
function mirrorError(run:Run){
  if(run.mirrorFailed)return;
  run.mirrorFailed=true;
  note('폴더에 자동 저장하지 못했어요. 이전 녹음에서 파일로 저장할 수 있어요.');
}
function scheduleMirror(run:Run){
  if(!run.mirror||run.mirrorFailed)return;
  const job=run.mirror.update(run.saved.count,run.textCount);
  if(run.mirrorJob!==job){
    run.mirrorJob=job;
    void job.catch(()=>mirrorError(run));
  }
}
function captureText(run:Run,{interim,finals}:CaptionUpdate){
  if(active!==run)return;
  if(!run.stopping&&run.recorder.state==='recording'&&(interim||finals.length)) showCaption(interim||finals.at(-1)||'',!!interim);
  const seconds=Math.floor(duration(run));
  for(const text of finals){
    if(run.textFailed||run.textPending>=32){
      run.textFailed=true;
      note('전사 기록을 더 저장하지 못했어요. 녹음은 계속돼요.');
      break;
    }
    run.textPending++;
    run.textQueue=run.textQueue.then(async()=>{
      if(run.captionWriteFailed)return;
      await writeCaption(database(),run.saved.id,run.textCount,seconds,text);
      run.textCount++;
      scheduleMirror(run);
    }).catch(()=>{
      run.textFailed=run.captionWriteFailed=true;
      note('전사 기록을 더 저장하지 못했어요. 녹음은 계속돼요.');
    }).finally(()=>{run.textPending--;});
  }
}
async function speechAvailability(install=false){
  if(!Speech||preparing)return;
  preparing=true;$.speech.disabled=true;
  try{
    let state=await Speech.available(localOptions);
    if(install&&(state==='downloadable'||state==='downloading')){
      note('한국어 음성 팩을 준비하고 있어요…');
      if(await Speech.install(localOptions)) state=await Speech.available(localOptions);
      else note('한국어 음성 팩을 설치하지 못했어요.');
    }
    speechStatus=state;
    $.speech.hidden=state==='available'||state==='unavailable';
    if(state==='available'&&install)note('한국어 전사가 준비됐어요.');
    else if(state==='unavailable')note('이 브라우저에서는 기기 내 한국어 전사를 사용할 수 없어요.');
  }catch{
    speechStatus='unavailable';$.speech.hidden=true;
    note('기기 내 전사를 사용할 수 없어요. 녹음은 할 수 있어요.');
  }finally{preparing=false;$.speech.disabled=!!active;}
}
async function chooseFolder(){
  if(active||exporting||typeof pickers.showDirectoryPicker!=='function')return;
  try{
    folder=await pickers.showDirectoryPicker({id:'dayreco-auto-save',mode:'readwrite'});
    $.folder.textContent='저장 폴더 변경';
    note('지정한 폴더에 녹음과 전사를 자동 저장해요.');
  }catch(error){if(errorName(error)!=='AbortError')note('폴더를 열지 못했어요. 다른 폴더를 선택해 주세요.');}
}
function unlockExports(){
  exporting=false;$.download.disabled=false;$['text-download'].disabled=false;$.record.disabled=!db;
  $.saved.disabled=false;$.folder.disabled=false;$.speech.disabled=false;
}
async function exportText(){
  if(!selected||!captionCount||active||exporting)return;
  const session=selected,count=captionCount;
  const filename='dayreco-'+new Date(session.started).toISOString().replace(/[:.]/g,'-')+'.txt';
  exporting=true;ui('saving','전사 파일을 내보내고 있어요…');
  let sink:FileSystemWritableFileStream|null=null;
  try{
    if(typeof pickers.showSaveFilePicker==='function')sink=await (await pickers.showSaveFilePicker({suggestedName:filename})).createWritable();
    const lines:string[]|null=sink?null:[];let chars=0;
    for(let index=0;index<count;index++){
      const row=await getCaption(database(),session.id,index);
      if(!row)throw new Error('Missing caption');
      const line=captionLine(row);
      if(sink)await sink.write(line);
      else{chars+=line.length;if(chars>2*1024*1024)throw new Error('Transcript too large for an in-memory download');lines?.push(line);}
    }
    if(sink){await sink.close();sink=null;}
    else{
      const url=URL.createObjectURL(new Blob(lines??[],{type:'text/plain;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
    ui('ready',lines?'전사 다운로드를 요청했어요.':'전사 파일을 저장했어요.');
  }catch(error){
    try{await sink?.abort();}catch{}
    ui('ready',errorName(error)==='AbortError'?'전사 저장을 취소했어요.':'전사 파일을 저장하지 못했어요.');
  }finally{unlockExports();}
}
$.folder.hidden=typeof pickers.showDirectoryPicker!=='function';
$.folder.addEventListener('click',()=>void chooseFolder());
$.speech.addEventListener('click',()=>void speechAvailability(true));
$['text-download'].addEventListener('click',()=>void exportText());
if(Speech)void speechAvailability();
else note('이 브라우저에서는 기기 내 전사를 사용할 수 없어요.');
$.record.addEventListener('click',()=>active?end(active):void start());
$.pause.addEventListener('click',()=>{
  const run=active;if(!run||run.stopping)return;
  try{
    if(run.recorder.state==='recording'){freezeClock(run);run.recorder.pause();run.speech?.pause();showCaption('');scheduleClock();ui('paused','녹음을 잠시 멈췄어요.');}
    else if(run.recorder.state==='paused'){run.recorder.resume();run.clock=performance.now();scheduleClock();run.speech?.resume();ui('recording','녹음 중입니다…');}
  }catch{run.failed=true;end(run);}
});
$.download.addEventListener('click',()=>void saveFile());
$.saved.addEventListener('change',async()=>{
  selected=library.find(item=>item.id===$.saved.value)||null;
  const item=selected;captionCount=0;
  ui('ready','저장된 녹음을 선택했어요.');
  try{const n=item?await countCaptions(database(),item.id):0;if(selected===item&&!active){captionCount=n;$['text-download'].hidden=!n;}}catch{}
});
addEventListener('beforeunload',event=>{if(active){event.preventDefault();event.returnValue='';}});
addEventListener('pagehide',()=>{if(active){end(active);release(active);}});
ui('starting','이 기기의 녹음 저장소를 열고 있어요…');
try{db=await openRecordings();await refresh();ui(selected?'ready':'idle',selected?'이 기기에 저장된 녹음이 있어요.':'녹음할 준비가 됐어요.');}
catch{db=null;ui('failed','기기 저장소를 열 수 없어요. 브라우저 설정이나 저장 공간을 확인해 주세요.');}
