export const SLICE_MS=1500;
export const MAX_PENDING_BYTES=4*1024*1024;
export const MAX_PENDING_CHUNKS=8;
export const MAX_BLOB_EXPORT=64*1024*1024;
export const FORMAT_OPTIONS=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'];
export const extension=(type:string)=>type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';
export function timecode(seconds:number){
  const n=Math.floor(Math.max(0,seconds));
  return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');
}
export function byteLabel(bytes:number){
  if(bytes<1024)return bytes+' B';
  if(bytes<1048576)return (bytes/1024).toFixed(1)+' KB';
  return (bytes/1048576).toFixed(1)+' MB';
}
