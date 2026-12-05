function parse(md){
  const lines=md.trim().split(/\r?\n/), title=lines.shift()?.match(/^# (.+)$/)?.[1];
  if(!title||/[<>]/.test(md)) throw Error('Invalid title or raw HTML');
  const sections=[], evidence={}; let section=null,lang=null, inEvidence=false;
  for(const raw of lines){const line=raw.trim();if(!line)continue;
    if(line==='## Evidence'){if(inEvidence)throw Error('Duplicate evidence');inEvidence=true;section=null;continue;}
    if(inEvidence){const m=line.match(/^- (E\d{2}) (https:\/\/github\.com\/hslcrb\/dayreco\/commit\/[0-9a-f]{40})$/);if(!m||Object.hasOwn(evidence,m[1]))throw Error('Invalid evidence');evidence[m[1]]=m[2];continue;}
    const s=line.match(/^## (S\d{2})$/);if(s){if(sections.some(v=>v.id===s[1]))throw Error('Duplicate section');section={id:s[1],ko:[],en:[],ja:[]};sections.push(section);lang=null;continue;}
    const l=line.match(/^### (ko|en|ja)$/);if(l&&section){if(section[l[1]].length||lang===l[1])throw Error('Duplicate language');lang=l[1];continue;}
    if(!section||!lang||line.startsWith('#')||line.startsWith('- ')||/\[[^\]]*\]\(/.test(line))throw Error('Unsupported Markdown structure');section[lang].push(line);
  }
  if(!sections.length||!Object.keys(evidence).length)throw Error('Missing sections/evidence');
  for(const s of sections){let expected=null;for(const l of ['ko','en','ja']){if(!s[l].length)throw Error('Missing language: '+s.id+'/'+l);const refs=s[l].join(' ').match(/\[E\d{2}\]/g)||[];if(!refs.length||refs.some(v=>!Object.hasOwn(evidence,v.slice(1,-1))))throw Error('Missing/unknown evidence');const key=[...new Set(refs)].sort().join(',');if(expected!==null&&expected!==key)throw Error('Evidence parity: '+s.id);expected=key;}}
  return {title,sections,evidence};
}

function esc(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}

function h(tag,props,...children){const safe=new Set(['main','h1','h2','h3','section','article','p','nav','a','ul','li','footer']);if(!safe.has(tag))throw Error('Invalid tag');const attrs=Object.entries(props||{}).map(([k,v])=>{if(!['class','id','lang','href','aria-label'].includes(k))throw Error('Invalid attribute');if(k==='href'&&!/^(?:#[A-Za-z0-9-]+|\.\.\/|https:\/\/github\.com\/hslcrb\/dayreco\/commit\/[0-9a-f]{40})$/.test(v))throw Error('Invalid link');return ' '+k+'="'+esc(v)+'"';}).join('');return '<'+tag+attrs+'>'+children.flat(Infinity).map(v=>typeof v==='object'&&v!==null&&Object.hasOwn(v,'html')?v.html:esc(v??'')).join('')+'</'+tag+'>';}

function node(tag,props,...children){return {html:h(tag,props,...children)};}

function renderBody(data){
  const N=node, langs={ko:'한국어',en:'English',ja:'日本語'};
  const para=line=>N('p',null,...line.split(/(\[E\d{2}\])/g).map(x=>/^\[E\d{2}\]$/.test(x)?N('a',{href:'#'+x.slice(1,-1)},x):x));
  return [N('nav',{'aria-label':'Dayreco'},N('a',{href:'../'},'Dayreco'), ...Object.keys(langs).map(l=>N('a',{href:'#'+l},langs[l]))),N('h1',null,data.title),
  ...Object.entries(langs).map(([l,label])=>N('section',{id:l,lang:l},N('h2',null,label),...data.sections.map(s=>N('article',null,N('h3',null,s.id),...s[l].map(para))))),
  N('section',{id:'evidence'},N('h2',null,'Evidence'),N('ul',null,...Object.entries(data.evidence).map(([id,url])=>N('li',{id},N('a',{href:url},id+' · '+url.split('/').at(-1))))))];
}

function emit(data){return '/* Generated from docs/INTEGRATED-HISTORY.md; do not edit. */\nimport {h, renderBody} from "../../scripts/history-core.mjs";\ndeclare global { namespace JSX { interface IntrinsicElements { main: { class: string; children?: unknown } } } }\nconst data = '+JSON.stringify(data,null,2)+';\nexport default function History() { return <main class="history">{renderBody(data)}</main>; }\n';}

function shell(body){return '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#000"><title>Dayreco · Integrated history</title><link rel="stylesheet" href="../styles.css"><link rel="stylesheet" href="./history.css"></head><body>'+body+'</body></html>\n';}
export {parse,h,renderBody,emit,shell};
