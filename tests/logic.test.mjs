import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, SWEEP_MS, waveCell } from '../site/wave.mjs';
import { byteLabel, extension, timecode, MAX_PENDING_BYTES, MAX_BLOB_EXPORT } from '../site/format.mjs';
test('wave moves left to right and changes the selected cells each pass',()=>{
  const hits=t=>Array.from({length:COLS*ROWS},(_,i)=>[Math.floor(i/ROWS),i%ROWS]).filter(([c,r])=>waveCell(c,r,t,39)>0.24);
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

test('a rolling crest is gently curved across rows instead of vertically aligned', () => {
  for (const t of [0.34, 0.46, 0.58, 0.69].map(f => SWEEP_MS * f)) {
    const centers = Array.from({length:ROWS}, (_, r) => {
      let moment = 0, weight = 0;
      for (let c = 0; c < COLS; c++) {
        const value = Math.max(0, waveCell(c,r,t,39));
        moment += value * value * c;
        weight += value * value;
      }
      return moment / weight;
    });
    assert.ok(centers.every(Number.isFinite));
    const spread = Math.max(...centers) - Math.min(...centers);
    assert.ok(spread > 4 && spread < 12, 'row-crest spread: ' + spread);
  }
});

test('a cell fades with small brightness steps and cycles close without a flash', () => {
  const values = [];
  for (let ms = 0; ms <= SWEEP_MS; ms += 1000/30) {
    values.push(Math.max(0,waveCell(27,4,ms,39)));
  }
  assert.ok(Math.max(...values) > 0.6 && Math.max(...values) <= 1);
  assert.ok(values.filter(v=>v>0.03&&v<0.65).length>=6);
  assert.ok(values.slice(1).every((v,i)=>Math.abs(v-values[i])<=0.26));
  for (const t of [0, SWEEP_MS-1]) {
    assert.ok(Array.from({length:COLS*ROWS},(_,i)=>waveCell(Math.floor(i/ROWS), i%ROWS, t, 39)).every(v=>v===0));
  }
});
