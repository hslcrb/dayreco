// 오디오는 청크 단위로 로컬 DB에 기록 / Persist audio chunks locally, not in a session-sized array.
export function openRecordings(){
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
export function write(db,session,blob){
  return new Promise((resolve,reject)=>{
    const tx=durable(db,blob?['sessions','chunks']:['sessions']);
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error||new Error('저장을 완료하지 못했어요.'));
    if(blob)tx.objectStore('chunks').put({id:session.id,index:session.count-1,blob});
    tx.objectStore('sessions').put(session);
  });
}
export function read(db,store,method,key){
  return new Promise((resolve,reject)=>{
    const r=db.transaction(store).objectStore(store)[method](key);
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
}
export function getChunk(db,id,index){return read(db,'chunks','get',[id,index]);}
export async function listRecordings(db){
  const records=await read(db,'sessions','getAll');
  return records.filter(r=>r.count>0).sort((a,b)=>b.started-a.started);
}

function durable(db,stores){
  try{return db.transaction(stores,'readwrite',{durability:'strict'});}
  catch{return db.transaction(stores,'readwrite');}
}
export function writeCaption(db,id,index,seconds,text){
  return new Promise((resolve,reject)=>{
    const tx=durable(db,['captions']);
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error||new Error('Caption transaction aborted'));
    tx.objectStore('captions').put({id,index,seconds,text});
  });
}
export const getCaption=(db,id,index)=>read(db,'captions','get',[id,index]);
export const countCaptions=(db,id)=>read(db,'captions','count',IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]));
