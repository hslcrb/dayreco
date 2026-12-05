import {readFile,writeFile,mkdir,mkdtemp,rm,rename} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {parse,emit,shell} from './history-core.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const tsx='docs/generated/history.tsx', html='site/history/index.html';
const text=emit(parse(await readFile(join(root,'docs/INTEGRATED-HISTORY.md'),'utf8')));
const check=process.argv.includes('--check');
const temp=await mkdtemp(join(tmpdir(),'dayreco-history-'));
try {
  // Isolated source tree; validation and compiler run before touching outputs.
  await mkdir(join(temp,'docs/generated'),{recursive:true});
  await mkdir(join(temp,'scripts'),{recursive:true});
  await writeFile(join(temp,tsx),text);
  await writeFile(join(temp,'scripts/history-core.mjs'),await readFile(join(root,'scripts/history-core.mjs')));
  execFileSync(process.execPath,[join(root,'node_modules/typescript/bin/tsc'),'--strict','--allowJs','--jsx','react','--jsxFactory','h','--target','ES2022','--module','ESNext','--moduleResolution','Bundler','--skipLibCheck','--outDir','out',tsx],{cwd:temp,stdio:'inherit'});
  await rename(join(temp,'out/docs/generated/history.js'),join(temp,'out/docs/generated/history.mjs'));
  const {default:History}=await import(pathToFileURL(join(temp,'out/docs/generated/history.mjs')).href);
  const page=shell(History());
  for(const [path,content] of [[tsx,text],[html,page]]) {
    const dest=join(root,path);
    if(check){if(await readFile(dest,'utf8')!==content)throw Error('History output drift: '+path);}
    else{await mkdir(new URL('.',pathToFileURL(dest)),{recursive:true});await writeFile(dest,content);}
  }
  console.log(check?'History artifacts match':'History TSX and HTML generated');
} finally {await rm(temp,{recursive:true,force:true});}
