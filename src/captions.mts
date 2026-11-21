import type {CaptionSession,CaptionUpdate} from './types.mts';

export type LocalSpeechStatus='available'|'downloadable'|'downloading'|'unavailable';
type LocalOptions={langs:readonly string[];processLocally:true};
export interface LocalSpeechEvent {
  readonly resultIndex:number;
  readonly results:ArrayLike<{readonly isFinal:boolean;readonly 0?:{readonly transcript:string}}>;
}
interface LocalSpeechEngine {
  lang:string;
  processLocally:boolean;
  interimResults:boolean;
  continuous:boolean;
  onresult:((event:LocalSpeechEvent)=>void)|null;
  onerror:((event:{error:string})=>void)|null;
  onend:(()=>void)|null;
  start(track:MediaStreamTrack):void;
  stop():void;
  abort():void;
}
export interface LocalSpeechConstructor {
  new():LocalSpeechEngine;
  available(options:LocalOptions):Promise<LocalSpeechStatus>;
  install(options:LocalOptions):Promise<boolean>;
}
type SpeechScope={SpeechRecognition?:LocalSpeechConstructor;webkitSpeechRecognition?:LocalSpeechConstructor};
// 서버 음성 인식으로 내려가지 않는다. / Never fall back to cloud recognition.
export const localOptions = { langs:['ko-KR'], processLocally:true } as const satisfies LocalOptions;
export function localEngine(scope:SpeechScope = globalThis as SpeechScope):LocalSpeechConstructor|null {
  const Ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  if (typeof Ctor?.available !== 'function' || typeof Ctor.install !== 'function') return null;
  try { return 'processLocally' in new Ctor() ? Ctor : null; } catch { return null; }
}
export function parseSpeech(event:LocalSpeechEvent):CaptionUpdate {
  let interim = '';
  const finals = [];
  for (let i=event.resultIndex; i<event.results.length; i++) {
    const result = event.results[i];
    const text = result?.[0]?.transcript?.trim().slice(0,2000);
    if (!text) continue;
    if (result?.isFinal) finals.push(text);
    else interim = (interim + ' ' + text).trim().slice(-300);
  }
  return {finals,interim};
}
export function startCaptions(Ctor:LocalSpeechConstructor,track:MediaStreamTrack,
  {result,status}:{result(value:CaptionUpdate):void;status(message:string):void}):CaptionSession {
  const engine = new Ctor();
  engine.lang = localOptions.langs[0];
  engine.processLocally = true;
  if (engine.processLocally !== true) throw new Error('On-device recognition is required');
  engine.interimResults = true;
  engine.continuous = true;
  let wanted = false, running = false, retry = 0, failures = 0;
  let done:(()=>void)|undefined;
  function begin() {
    if (!wanted || running || track.readyState !== 'live') return;
    try { engine.start(track); running = true; }
    catch { wanted = false; status('이 브라우저에서는 전사를 시작할 수 없어요. 녹음은 계속돼요.'); }
  }
  engine.onresult = event => { failures=0; result(parseSpeech(event)); };
  engine.onerror = event => {
    if (!wanted || event.error === 'aborted' || event.error === 'no-speech') return;
    wanted = false;
    status('실시간 전사가 중단됐어요. 녹음은 계속돼요.');
  };
  engine.onend = () => {
    running = false;
    done?.(); done = undefined;
    if (wanted && ++failures <= 5) retry = setTimeout(begin, 350 * failures);
    else if (wanted) { wanted=false; status('실시간 전사 연결이 끊겼어요. 녹음은 계속돼요.'); }
  };
  return {
    resume(){ wanted=true; failures=0; clearTimeout(retry); begin(); },
    pause(){ wanted=false; clearTimeout(retry); if(running) try { engine.stop(); } catch {} },
    close(){
      wanted=false; clearTimeout(retry);
      if (!running) return Promise.resolve();
      return new Promise<void>(resolve=>{
        let timer:number;
        done=()=>{clearTimeout(timer);resolve();};
        timer=setTimeout(()=>{engine.onresult=null;try {engine.abort();}catch{} done?.();},850);
        try {engine.stop();}catch{done?.();}
      });
    }
  };
}
