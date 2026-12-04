import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,emit,renderBody,h,shell} from '../scripts/history-core.mjs';
const md=readFileSync(new URL('../docs/INTEGRATED-HISTORY.md',import.meta.url),'utf8');
const data=parse(md);
test('history has matching language evidence and committed output',()=>{
  assert.ok(data.sections.length>0);
  for(const s of data.sections)for(const l of ['ko','en','ja'])assert.ok(s[l].length);
  assert.equal(emit(data),readFileSync(new URL('../docs/generated/history.tsx',import.meta.url),'utf8'));
  assert.equal(shell(h('main',{class:'history'},renderBody(data))),readFileSync(new URL('../site/history/index.html',import.meta.url),'utf8'));
});
test('invalid language, evidence, raw HTML and link rejected',()=>{
  for(const invalid of [md.replace('### ja','### fr'),md.replace('[E01]','[E99]'),md+'\n<script>alert(1)</script>',md.replace('https://github.com/','https://example.com/')])assert.throws(()=>parse(invalid));
  assert.throws(()=>h('a',{href:'javascript:alert(1)'},'unsafe'));
  assert.equal(h('p',null,'<script> &'),'<p>&lt;script&gt; &amp;</p>');
});
test('editing one language changes rendered output without modifying the other languages',()=>{
  const changed=md.replace(data.sections[0].en[0],data.sections[0].en[0]+' Updated.');
  const next=parse(changed);
  assert.notEqual(emit(next),emit(data));
  assert.deepEqual(next.sections.map(s=>s.ko),data.sections.map(s=>s.ko));
  assert.deepEqual(next.sections.map(s=>s.ja),data.sections.map(s=>s.ja));
  assert.ok(shell(h('main',{class:'history'},renderBody(next))).includes('Updated.'));
});
