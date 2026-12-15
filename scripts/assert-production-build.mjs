import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const marker = JSON.parse(await readFile(new URL('../dist/interest-build.json', import.meta.url), 'utf8'));
const expected = process.argv.includes('--preview') ? 'preview' : 'production';
if (marker.mode !== expected) throw new Error(`Build mode ${marker.mode} cannot be deployed here; expected ${expected}.`);
const sourceHash = createHash('sha256');
for (const name of ['app.html', 'assets/js/ble/ui.js', 'assets/js/ble/lights.js', 'assets/js/ble/protocol.js']) {
  sourceHash.update(await readFile(new URL(`../${name}`, import.meta.url)));
}
if (marker.sourceHash !== sourceHash.digest('hex')) throw new Error('Der Web-Build ist veraltet. Bitte zuerst npm run build ausführen.');
console.log(`${expected} build marker verified.`);
