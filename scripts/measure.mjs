import { execFileSync } from 'node:child_process';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
async function size(path) {
  let info;
  try { info = await stat(path); } catch { return 0; }
  if (info.isFile()) return info.size;
  let total=0;
  for (const entry of await readdir(path)) total += await size(join(path,entry));
  return total;
}
const listed=[...new Set(execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{encoding:'utf8'}).trim().split(/\r?\n/))];
const files=[];
for (const path of listed) { try { if ((await stat(path)).isFile()) files.push(path); } catch {} }
const source=files.filter(path=>['.js','.cpp','.h','.html','.css'].includes(extname(path)) &&
  (path.startsWith('assets/') || path.startsWith('firmware/') || !path.includes('/')));
let sourceBytes=0, sourceLines=0;
for (const path of source) { const data=await readFile(path); sourceBytes+=data.length; sourceLines+=data.toString('utf8').trimEnd().split(/\r?\n/).length; }
const lock=JSON.parse(await readFile('package-lock.json','utf8'));
const dependencies=[];
function collect(deps) { for (const [name,value] of Object.entries(deps||{})) { dependencies.push(`${name}@${value.version}`); collect(value.dependencies); } }
collect(lock.dependencies);
const logBytes=await readFile('.cache/firmware-build.log');
const log=logBytes.toString(logBytes[0]===255 && logBytes[1]===254 ? 'utf16le' : 'utf8');
const builds={};
for (const match of log.matchAll(/Processing (\w+)[\s\S]*?RAM:\s+[^\n]*?used (\d+) bytes[\s\S]*?Flash:\s+[^\n]*?used (\d+) bytes/g)) {
  builds[match[1]]={staticRamBytes:Number(match[2]),flashBytes:Number(match[3])};
}
const data={date:'2026-11-30',sourceFiles:source.length,sourceLines,sourceBytes,
  trackedAndNewBytes:await Promise.all(files.map(size)).then(items=>items.reduce((a,b)=>a+b,0)),
  projectBytes:await size('.'),webBuildBytes:await size('dist'),bundleBytes:await size('dist/assets/js/ble/rhea-ble.bundle.js'),
  appOwnBuildBytes:await size('dist/app.html')+await size('dist/assets/js/app.js')+await size('dist/assets/js/ble/rhea-ble.bundle.js'),
  websiteOwnBuildBytes:await Promise.all(['index.html','shop.html','rhea-hero.html','legal.html','404.html','assets/js/product.js','assets/css/product.css'].map(path=>size('dist/'+path))).then(items=>items.reduce((a,b)=>a+b,0)),
  sharedImageBytes:await size('dist/assets/images'),
  dependencyBytes:await size('node_modules'),javascriptDirectDependencies:3,javascriptLockEntries:dependencies.length,
  directories:{pio:await size('firmware/.pio'),git:await size('.git'),tools:await size('.tools'),cache:await size('.cache'),dist:await size('dist')},
  firmware:builds};
await writeFile('docs/measurements.json',JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify(data,null,2));
