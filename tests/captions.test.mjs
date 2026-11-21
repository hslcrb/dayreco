import test from 'node:test';
import assert from 'node:assert/strict';
import { localOptions, parseSpeech, localEngine } from '../site/captions.mjs';
import { checkpointName, createMirror } from '../site/checkpoint.mjs';

test('local speech cannot fall through to a browser cloud recognizer', () => {
  class Local { processLocally=false; static available(){} static install(){} }
  assert.equal(localEngine({SpeechRecognition:Local}),Local);
  class Remote { static available(){} static install(){} }
  assert.equal(localEngine({SpeechRecognition:Remote}),null);
  assert.equal(localOptions.processLocally,true);
  assert.deepEqual(localOptions.langs,['ko-KR']);
});

test('committed phrases are distinct from the rotating interim caption', () => {
  const phrase=(transcript,isFinal)=>Object.assign([{transcript}],{isFinal});
  assert.deepEqual(parseSpeech({resultIndex:1,results:[phrase('이미 저장',true),phrase(' 새 문장 ',true),phrase('쓰는 중',false)]}),{finals:['새 문장'],interim:'쓰는 중'});
});

test('folder mirror closes batches, flushes remainder and streams a playable final file', async () => {
  const files=new Map();
  const dir=prefix=>({
    async getDirectoryHandle(name){return dir(prefix+name+'/');},
    async getFileHandle(name){
      return {async createWritable(){
        const chunks=[];
        return {async write(value){chunks.push(value);},async close(){files.set(prefix+name,await new Blob(chunks).text());},async abort(){}};
      }};
    }
  });
  const session={id:'abc-xyz',started:0,mime:'audio/webm'};
  const source={audio:async i=>'ABCDEF'[i],caption:async i=>({text:['한','두'][i],seconds:i})};
  const mirror=await createMirror(dir(''),session,source);
  await mirror.update(3,0);
  assert.equal(files.size,0);
  await mirror.update(4,1);
  const recovery=[...files.entries()].filter(([k])=>k.includes('/recovery/'));
  assert.ok(recovery.some(([k,v])=>k.endsWith(checkpointName(0,4,'webm'))&&v==='ABCD'));
  assert.ok(recovery.some(([k,v])=>k.endsWith('caption-000001.txt')&&v.includes('한')));
  await mirror.finish(6,2);
  assert.ok([...files].some(([k,v])=>k.endsWith('/recording.webm')&&v==='ABCDEF'));
  assert.ok([...files].some(([k,v])=>k.endsWith('/transcript.txt')&&v.includes('한')&&v.includes('두')));
});
