import { readdir, readFile, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
async function assertExactCase(base, target) {
  let directory = base;
  for (const part of target.split('/')) {
    if (!part || part === '.') continue;
    if (part !== '..' && !(await readdir(directory)).includes(part)) throw new Error(`Wrong filename case or missing path: ${target}`);
    directory = resolve(directory, part);
  }
}
async function checkScripts(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) await checkScripts(path);
    else if (/\.(m?js)$/.test(path)) {
      const result = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
      if (result.status !== 0) throw new Error(result.stderr);
    }
  }
}
await checkScripts('assets/js');
for (const name of (await readdir('.')).filter(name => name.endsWith('.html'))) {
  const html = await readFile(name, 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  if (new Set(ids).size !== ids.length) throw new Error(`Duplicate HTML ID in ${name}`);
  for (const [, reference] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|tel:|data:|#|\/)/.test(reference)) continue;
    const target = decodeURIComponent(reference.split(/[?#]/)[0]);
    if (target.endsWith('rhea-ble.bundle.js')) continue; // Generated in dist.
    if (target === 'RHEA-3D.html') { await access('assets/images/website-paket/RHEA-3D.html'); continue; }
    try { await access(resolve(dirname(name), target)); }
    catch { throw new Error(`Missing reference ${reference} in ${name}`); }
    await assertExactCase(dirname(name), target);
  }
}
console.log('JavaScript syntax and local HTML references passed.');
