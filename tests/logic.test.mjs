import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, SWEEP_MS, waveCell } from '../site/wave.mjs';
import { byteLabel, extension, timecode, MAX_PENDING_BYTES, MAX_BLOB_EXPORT } from '../site/format.mjs';
test('wave moves left to right and changes the selected cells each pass',()=>{
  const hits=t=>Array.from({length:COLS*ROWS},(_,i)=>[Math.floor(i/ROWS),i%ROWS]).filter(([c,r])=>waveCell(c,r,t,39)>=0);
  const middle=t=>{const h=hits(t);return h.reduce((a,[c])=>a+c,0)/h.length;};
  assert.ok(middle(350)<middle(950));
  assert.ok(middle(950)<middle(1500));
  assert.notDeepEqual(hits(950),hits(950+SWEEP_MS));
});
test('timer, browser audio extensions and data size bounds',()=>{
  assert.equal(timecode(3661.5),'01:01:01');
  assert.equal(timecode(-1),'00:00:00');
  assert.equal(extension('audio/mp4;codecs=aac'),'m4a');
  assert.equal(extension('audio/webm;codecs=opus'),'webm');
  assert.equal(byteLabel(1024),'1.0 KB');
  assert.equal(MAX_PENDING_BYTES,4*1024*1024);
  assert.equal(MAX_BLOB_EXPORT,64*1024*1024);
});
