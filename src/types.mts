export interface Recording {
  readonly id:string;
  readonly started:number;
  readonly seconds:number;
  readonly mime:string;
  readonly bytes:number;
  readonly count:number;
  readonly complete:boolean;
}
export interface Caption {
  readonly seconds:number;
  readonly text:string;
}
export interface Chunk {
  readonly id:string;
  readonly index:number;
  readonly blob:Blob;
}
export interface FilePickers {
  showSaveFilePicker?(options:{suggestedName:string}):Promise<FileSystemFileHandle>;
  showDirectoryPicker?(options:{id:string;mode:'readwrite'}):Promise<FileSystemDirectoryHandle>;
}
export interface Mirror {
  update(audioCount:number,captionCount:number,flush?:boolean):Promise<void>;
  finish(audioCount:number,captionCount:number,complete?:boolean):Promise<void>;
}
export interface CaptionUpdate {
  readonly interim:string;
  readonly finals:readonly string[];
}
export interface CaptionSession {
  resume():void;
  pause():void;
  close():Promise<void>;
}
export interface Run {
  saved:Recording;
  readonly recorder:MediaRecorder;
  readonly stream:MediaStream;
  queue:Promise<void>;
  textQueue:Promise<void>;
  textCount:number;
  textPending:number;
  pendingBytes:number;
  pendingCount:number;
  clock:number|null;
  seconds:number;
  failed:boolean;
  writeFailed:boolean;
  stopping:boolean;
  finished:boolean;
  mirror?:Mirror;
  mirrorReady?:Promise<void>;
  mirrorJob?:Promise<void>;
  mirrorFailed?:boolean;
  speech?:CaptionSession;
  textFailed?:boolean;
  captionWriteFailed?:boolean;
}
