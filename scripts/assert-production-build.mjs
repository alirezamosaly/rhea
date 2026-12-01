import { readFile } from 'node:fs/promises';
const marker = JSON.parse(await readFile(new URL('../dist/interest-build.json', import.meta.url), 'utf8'));
const expected = process.argv.includes('--preview') ? 'preview' : 'production';
if (marker.mode !== expected) throw new Error(`Build mode ${marker.mode} cannot be deployed here; expected ${expected}.`);
console.log(`${expected} build marker verified.`);
