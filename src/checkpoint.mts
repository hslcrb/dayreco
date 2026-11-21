import type {Caption,Mirror,Recording} from './types.mts';
import {extension,timecode} from './format.mts';
const BATCH = 4;
const serial = (n:number) => String(n).padStart(6,'0');
export const checkpointName = (start:number,end:number,ext:string) => 'audio-'+serial(start+1)+'-'+serial(end)+'.'+ext+'.part';
export const captionLine = (row:Caption) => '['+timecode(row.seconds)+'] '+row.text.replace(/\s+/g,' ')+'\n';
export const sessionName = (session:Pick<Recording,'id'|'started'>) => 'dayreco-'+new Date(session.started).toISOString().replace(/[:.]/g,'-')+'-'+session.id.split('-')[0];

export async function writeFile(dir:FileSystemDirectoryHandle,name:string,body:(sink:FileSystemWritableFileStream)=>Promise<void>):Promise<void> {
  const file = await dir.getFileHandle(name,{create:true});
  const sink = await file.createWritable();
  try { await body(sink); await sink.close(); }
  catch (error) { try {await sink.abort();} catch {} throw error; }
}
async function copy(sink:FileSystemWritableFileStream,read:(index:number)=>Promise<Blob|string|null|undefined>,start:number,end:number):Promise<void> {
  for (let i=start;i<end;i++) {
    const part=await read(i);
    if (part==null) throw new Error('Missing saved block: '+i);
    await sink.write(part);
  }
}

// 디스크 복사 작업은 한 줄로 합치며 음성 Blob을 따로 쌓지 않는다.
// Coalesce disk work; keep only counters and stream one persisted block at a time.
export async function createMirror(root:FileSystemDirectoryHandle,session:Pick<Recording,'id'|'started'|'mime'>,source:{
  audio:(index:number)=>Promise<Blob|undefined>;
  caption:(index:number)=>Promise<Caption|undefined>;
}):Promise<Mirror> {
  const dir=await root.getDirectoryHandle(sessionName(session),{create:true});
  const recovery=await dir.getDirectoryHandle('recovery',{create:true});
  const ext=extension(session.mime);
  let audio=0, captions=0, wantAudio=0, wantCaptions=0, flushing=false;
  let job:Promise<void>|null=null;
  const line=async (i:number)=>{const row=await source.caption(i);return row==null?null:captionLine(row);};
  async function drain(){
    while (wantAudio-audio>=BATCH || (flushing&&wantAudio>audio) || wantCaptions>captions) {
      if (wantCaptions>captions) {
        await writeFile(recovery,'caption-'+serial(captions+1)+'.txt',sink=>copy(sink,line,captions,captions+1));
        captions++;
      }
      if (wantAudio-audio>=BATCH || (flushing&&wantAudio>audio)) {
        const end=Math.min(audio+BATCH,wantAudio);
        await writeFile(recovery,checkpointName(audio,end,ext),sink=>copy(sink,source.audio,audio,end));
        audio=end;
      }
    }
  }
  const pending=()=>wantAudio-audio>=BATCH||(flushing&&wantAudio>audio)||wantCaptions>captions;
  function update(audioCount:number,captionCount:number,flush=false):Promise<void>{
    wantAudio=Math.max(wantAudio,audioCount);wantCaptions=Math.max(wantCaptions,captionCount);flushing ||= flush;
    job ??= drain().then(()=>{job=null;return pending()?update(wantAudio,wantCaptions):undefined;},error=>{job=null;throw error;});
    return job;
  }
  return {
    update,
    async finish(audioCount,captionCount,complete=true){
      await update(audioCount,captionCount,true);
      if (!complete) return;
      if (audioCount) await writeFile(dir,'recording.'+ext,sink=>copy(sink,source.audio,0,audioCount));
      if (captionCount) await writeFile(dir,'transcript.txt',sink=>copy(sink,line,0,captionCount));
    }
  };
}
