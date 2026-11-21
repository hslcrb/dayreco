import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (name:string) => readFileSync(new URL(name==='wave.mts'?'../src/wave.mts':'../site/'+name, import.meta.url), 'utf8');
test('sketch labels are not colors: style, wave, and browser chrome use achromatic colors', () => {
  for (const name of ['styles.css', 'wave.mts', 'index.html']) {
    const colors = read(name).match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? [];
    for (const color of colors) {
      const channels = color.toLowerCase().slice(1).match(color.length === 4 ? /./g : /../g);
      assert.ok(channels.every(channel => channel === channels[0]), name + ': ' + color);
    }
  }
});
test('the wave viewport and controls have rounded corners', () => {
  const css = read('styles.css');
  assert.match(css, /\.signal\{[^}]*border-radius:[^;}]*/);
  assert.match(css, /button,select\{[^}]*border-radius:[^;}]*/);
});

test('the page offers file export without claiming recordings cannot leave the browser', () => {
  const html = read('index.html');
  assert.match(html, /id="download"[^>]*>파일 저장</);
  assert.doesNotMatch(html, /이 브라우저에만 남아요|이 기기에만 저장합니다/);
});
