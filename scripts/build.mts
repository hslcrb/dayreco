import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Static Pages deploys the generated artifact without running npm.
// Pages는 npm을 실행하지 않고 생성된 정적 산출물만 배포한다.
const root = fileURLToPath(new URL('..',import.meta.url));
const dest = new URL('../site/js/app.mjs',import.meta.url);
const result = await build({
  absWorkingDir: root,
  entryPoints: ['src/app.mts'],
  bundle: true,
  minify: true,
  write: false,
  platform: 'browser',
  target: 'es2022',
  format: 'esm',
  charset: 'utf8',
  banner: { js: '/* Generated from src/*.mts; do not edit. npm run build */' },
});
const contents = result.outputFiles[0]?.text;
if(!contents)throw new Error('No bundle generated');
if(process.argv.includes('--check')){
  if(await readFile(dest,'utf8')!==contents)throw new Error('Static bundle drift: run npm run build');
}else{
  await mkdir(new URL('./',dest),{recursive:true});
  await writeFile(dest,contents,'utf8');
}
