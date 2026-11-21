import { createWave } from './wave.mjs?v=mono1';
import { openRecordings, write, getChunk, listRecordings } from './storage.mjs';
import { SLICE_MS, MAX_PENDING_BYTES, MAX_PENDING_CHUNKS, MAX_BLOB_EXPORT, FORMAT_OPTIONS, extension, timecode, byteLabel } from './format.mjs';

const byId=id=>document.getElementById(id);
const $=Object.fromEntries(['message','timer','wave','state','amount','record','record-label','pause','download','files','saved'].map(id=>[id,byId(id)]));
const animate=createWave($.wave);
let db,active=null,selected=null,library=[],exporting=false,tick=0,objectUrl=null;
const dateLabel=new Intl.DateTimeFormat('ko-KR',{dateStyle:'short',timeStyle:'short'});
const phaseLabel={starting:'준비 중', idle:'대기 중', opening:'권한 요청', recording:'녹음 중', paused:'일시 정지', saving:'저장 중', ready:'저장 완료', failed:'확인 필요'};
function duration(run){
  return run.seconds+(run.clock===null?0:(performance.now()-run.clock)/1000);
}
function updateClock(){
  const n=Math.floor(active?duration(active):selected?.seconds||0);
  const label=timecode(n);
  if($.timer.textContent!==label){$.timer.textContent=label;$.timer.dateTime='PT'+n+'S';}
}
function ui(next,message){
  $.message.textContent=message;
  $.state.textContent=phaseLabel[next];
  const live=next==='recording'||next==='paused';
  $['record-label'].textContent=live?'녹음 끝내기':'녹음 시작';
  $.record.disabled=!db||exporting||['starting','opening','saving'].includes(next);
  $.pause.hidden=!live;
  $.pause.textContent=next==='paused'?'다시 녹음':'일시 정지';
  $.download.hidden=!selected||!!active;
  $.download.disabled=exporting;
  $.files.hidden=!library.length||!!active;
  $.saved.disabled=exporting;
  $.amount.textContent=byteLabel(active?active.saved.bytes:(selected?.bytes||0));
  animate(next==='recording');
  updateClock();
}
async function refresh(id){
  library=await listRecordings(db);
  selected=library.find(item=>item.id===id)||library[0]||null;
  const options=library.map(item=>{
    const label=dateLabel.format(item.started)+' · '+timecode(item.seconds)+(item.complete?'':' · 복구 가능');
    return new Option(label,item.id);
  });
  $.saved.replaceChildren(...options);
  if(selected)$.saved.value=selected.id;
}
function release(run){for(const track of run.stream.getTracks())track.stop();}
function freezeClock(run){run.seconds=duration(run);run.clock=null;}
function end(run,userMessage='녹음을 정리하고 있어요…'){
  if(active!==run||run.stopping)return;
  run.stopping=true;
  freezeClock(run);clearInterval(tick);
  ui('saving',userMessage);
  if(run.recorder.state!=='inactive'){
    try{run.recorder.stop();}catch{void finalize(run);}
  }else void finalize(run);
}
async function finalize(run){
  if(active!==run||run.finished)return;
  run.finished=true;freezeClock(run);clearInterval(tick);release(run);
  await run.queue;
  try{
    const final={...run.saved,seconds:run.failed?run.saved.seconds:run.seconds,complete:!run.failed};
    if(final.count)await write(db,final);
    await refresh(run.saved.id);
  }catch{run.failed=true;try{await refresh(run.saved.id);}catch{}}
  active=null;
  ui(run.failed?'failed':selected?'ready':'idle',run.failed
    ?'저장이 중단됐어요. 먼저 저장된 부분은 아래 목록에서 확인해 주세요.'
    :run.saved.count?'녹음이 기기에 저장됐어요.':'저장할 소리가 없어요. 다시 녹음해 주세요.');
}
// 느린 디스크에서는 청크를 계속 쌓지 않고, 저장된 부분을 남긴 채 종료합니다.
// Stop on backpressure instead of accumulating a recording in RAM.
function enqueue(run,blob){
  if(!blob.size||run.failed)return;
  if(run.pendingBytes+blob.size>MAX_PENDING_BYTES||run.pendingCount>=MAX_PENDING_CHUNKS){
    run.failed=true;end(run,'저장 속도가 느려 녹음을 마무리하고 있어요…');return;
  }
  run.pendingBytes+=blob.size;run.pendingCount++;
  const seconds=duration(run);
  run.queue=run.queue.then(async()=>{
    if(run.writeFailed)return;
    const updated={...run.saved,bytes:run.saved.bytes+blob.size,count:run.saved.count+1,seconds};
    await write(db,updated,blob);
    run.saved=updated;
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
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:{ideal:1}},video:false});
    const mimeType=FORMAT_OPTIONS.find(type=>MediaRecorder.isTypeSupported(type));
    const recorder=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),audioBitsPerSecond:64000});
    const saved={id:crypto.randomUUID(),started:Date.now(),seconds:0,mime:recorder.mimeType||mimeType||'audio/webm',bytes:0,count:0,complete:false};
    const run={saved,recorder,stream,queue:Promise.resolve(),pendingBytes:0,pendingCount:0,clock:null,seconds:0,failed:false,writeFailed:false,stopping:false,finished:false};
    recorder.ondataavailable=event=>enqueue(run,event.data);
    recorder.onstop=()=>{if(!run.stopping)end(run);else void finalize(run);};
    recorder.onerror=()=>{run.failed=true;end(run);};
    for(const track of stream.getTracks())track.addEventListener('ended',()=>end(run),{once:true});
    recorder.start(SLICE_MS);
    active=run;run.clock=performance.now();clearInterval(tick);tick=setInterval(updateClock,400);
    ui('recording','녹음 중입니다…');
  }catch(error){
    stream?.getTracks().forEach(track=>track.stop());
    const message=error?.name==='NotAllowedError'?'마이크 권한이 꺼져 있어요. 주소창에서 권한을 허용해 주세요.':error?.name==='NotFoundError'?'연결된 마이크가 없어요.':'마이크를 열 수 없어요. 연결이나 다른 앱 사용 여부를 확인해 주세요.';
    ui('failed',message);
  }
}
async function saveFile(){
  if(!selected||active||exporting)return;
  const session=selected,ext=extension(session.mime);
  const stamp=new Date(session.started).toISOString().replace(/[:.]/g,'-');
  const filename='dayreco-'+stamp+'.'+ext;
  exporting=true;ui('saving','녹음 파일을 내보내고 있어요…');
  let stream=null;
  try{
    if(typeof window.showSaveFilePicker==='function'){
      const handle=await window.showSaveFilePicker({suggestedName:filename});
      stream=await handle.createWritable();
    }else if(session.bytes>MAX_BLOB_EXPORT){
      ui('failed','64 MB를 넘는 녹음은 Chrome이나 Edge에서 파일로 저장해 주세요.');return;
    }
    const parts=stream?null:[];
    for(let index=0;index<session.count;index++){
      const item=await getChunk(db,session.id,index);
      if(!item?.blob)throw new Error('The saved recording has a missing chunk.');
      if(stream)await stream.write(item.blob);else parts.push(item.blob);
    }
    if(stream){await stream.close();stream=null;}
    else{
      if(objectUrl) URL.revokeObjectURL(objectUrl);
      const url=URL.createObjectURL(new Blob(parts,{type:session.mime}));objectUrl=url;
      const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
      setTimeout(()=>{if(objectUrl===url){URL.revokeObjectURL(url);objectUrl=null;}},30000);
    }
    ui('ready',parts?'브라우저에 다운로드를 요청했어요.':'파일 저장을 완료했어요.');
  }catch(error){
    try{await stream?.abort();}catch{}
    ui(error?.name==='AbortError'?'ready':'failed',error?.name==='AbortError'?'파일 저장을 취소했어요. 녹음은 그대로 남아 있어요.':'파일을 내보내지 못했어요. 녹음은 기기에 남아 있어요.');
  }finally{exporting=false;$.download.disabled=false;$.record.disabled=!db;$.saved.disabled=false;}
}
$.record.addEventListener('click',()=>active?end(active):void start());
$.pause.addEventListener('click',()=>{
  const run=active;if(!run||run.stopping)return;
  try{
    if(run.recorder.state==='recording'){freezeClock(run);run.recorder.pause();ui('paused','녹음을 잠시 멈췄어요.');}
    else if(run.recorder.state==='paused'){run.recorder.resume();run.clock=performance.now();ui('recording','녹음 중입니다…');}
  }catch{run.failed=true;end(run);}
});
$.download.addEventListener('click',()=>void saveFile());
$.saved.addEventListener('change',()=>{selected=library.find(item=>item.id===$.saved.value)||null;ui('ready','저장된 녹음을 선택했어요.');});
addEventListener('beforeunload',event=>{if(active){event.preventDefault();event.returnValue='';}});
addEventListener('pagehide',()=>{if(active){end(active);release(active);}});
ui('starting','이 기기의 녹음 저장소를 열고 있어요…');
try{db=await openRecordings();await refresh();ui(selected?'ready':'idle',selected?'이 기기에 저장된 녹음이 있어요.':'녹음할 준비가 됐어요.');}
catch{db=null;ui('failed','기기 저장소를 열 수 없어요. 브라우저 설정이나 저장 공간을 확인해 주세요.');}
