import type {Caption,Chunk,Recording} from './types.mts';

// 오디오는 청크 단위로 로컬 DB에 기록 / Persist audio chunks locally, not in a session-sized array.
export function openRecordings():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('dayreco-recordings',2);
    req.onupgradeneeded=event=>{
      if(event.oldVersion<1){
        req.result.createObjectStore('sessions',{keyPath:'id'});
        req.result.createObjectStore('chunks',{keyPath:['id','index']});
      }
      if(event.oldVersion<2) req.result.createObjectStore('captions',{keyPath:['id','index']});
    };
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('다른 탭에서 저장소를 사용하고 있어요.'));
    req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};
  });
}
export function write(db:IDBDatabase,session:Recording,blob?:Blob):Promise<void>{
  return new Promise((resolve,reject)=>{
    const tx=durable(db,blob?['sessions','chunks']:['sessions']);
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error||new Error('저장을 완료하지 못했어요.'));
    if(blob)tx.objectStore('chunks').put({id:session.id,index:session.count-1,blob});
    tx.objectStore('sessions').put(session);
  });
}
function read<T>(db:IDBDatabase,store:'sessions'|'chunks'|'captions',
  get:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  return new Promise((resolve,reject)=>{
    const r=get(db.transaction(store).objectStore(store));
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
}
export function getChunk(db:IDBDatabase,id:string,index:number):Promise<Chunk|undefined>{
  return read<unknown>(db,'chunks',store=>store.get([id,index])).then(value=>
    value&&typeof value==='object'&&'blob' in value&&value.blob instanceof Blob?value as Chunk:undefined);
}
export async function listRecordings(db:IDBDatabase):Promise<Recording[]>{
  const records=await read<unknown[]>(db,'sessions',store=>store.getAll());
  return records.filter(isRecording).filter(r=>r.count>0).sort((a,b)=>b.started-a.started);
}

function isRecording(value:unknown):value is Recording {
  if(!value||typeof value!=='object')return false;
  const r=value as Partial<Recording>;
  return typeof r.id==='string'&&typeof r.mime==='string'&&typeof r.complete==='boolean'&&
    typeof r.started==='number'&&Number.isFinite(r.started)&&Math.abs(r.started)<=8.64e15&&
    typeof r.seconds==='number'&&Number.isFinite(r.seconds)&&r.seconds>=0&&
    typeof r.count==='number'&&Number.isSafeInteger(r.count)&&r.count>=0&&
    typeof r.bytes==='number'&&Number.isSafeInteger(r.bytes)&&r.bytes>=0;
}

function durable(db:IDBDatabase,stores:string[]):IDBTransaction{
  try{return db.transaction(stores,'readwrite',{durability:'strict'});}
  catch{return db.transaction(stores,'readwrite');}
}
export function writeCaption(db:IDBDatabase,id:string,index:number,seconds:number,text:string):Promise<void>{
  return new Promise((resolve,reject)=>{
    const tx=durable(db,['captions']);
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error||new Error('Caption transaction aborted'));
    tx.objectStore('captions').put({id,index,seconds,text});
  });
}
export async function getCaption(db:IDBDatabase,id:string,index:number):Promise<Caption|undefined>{
  const value=await read<unknown>(db,'captions',store=>store.get([id,index]));
  if(!value||typeof value!=='object'||!('text' in value)||typeof value.text!=='string'||
    !('seconds' in value)||typeof value.seconds!=='number'||!Number.isFinite(value.seconds))return undefined;
  return {seconds:value.seconds,text:value.text};
}
export const countCaptions=(db:IDBDatabase,id:string):Promise<number>=>
  read(db,'captions',store=>store.count(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER])));
