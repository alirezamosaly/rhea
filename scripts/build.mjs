import { build, transform } from 'esbuild';
import { readFile, writeFile, mkdir, cp, readdir, stat, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep } from 'node:path';
import './generate-protocol.mjs';
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const emulators = process.argv.includes('--emulators');
await mkdir(output, { recursive: true });
// Copy an explicit allowlist; firmware, test data and development tools never ship.
for (const name of ['index.html', 'app.html', 'shop.html', 'rhea-hero.html', 'legal.html', '404.html']) {
  await cp(new URL(name, root), new URL(name, output));
}
await cp(new URL('assets/images/', root), new URL('assets/images/', output), { recursive: true });
await mkdir(new URL('assets/css/', output), { recursive: true });
for (const name of await readdir(new URL('assets/css/', root))) {
  const result = await transform(await readFile(new URL(`assets/css/${name}`, root), 'utf8'), { loader: 'css', minify: true });
  await writeFile(new URL(`assets/css/${name}`, output), result.code);
}
await build({
  entryPoints: {
    'assets/js/app': 'assets/js/app.js',
    'assets/js/product': 'assets/js/product.js',
    'assets/js/legal-consent': 'assets/js/legal-consent.js',
    'assets/js/ble/rhea-ble.bundle': 'assets/js/ble/index.js',
  },
  bundle: true, minify: true, format: 'iife', target: 'es2022', outdir: 'dist', legalComments: 'eof',
});
// Separate ESM entry: Firebase/Auth/App Check are lazy chunks, never app dependencies.
const chunkDirectory = resolve(fileURLToPath(new URL('assets/js/interest-chunks/', output)));
const outputDirectory = resolve(fileURLToPath(output));
if (!chunkDirectory.startsWith(outputDirectory + sep)) throw new Error('Invalid build chunk directory');
await rm(chunkDirectory, { recursive: true, force: true });
await build({
  entryPoints: { 'assets/js/interest/ui': 'assets/js/interest/ui.js' },
  bundle: true, minify: true, format: 'esm', splitting: true, target: 'es2022',
  outdir: 'dist', chunkNames: 'assets/js/interest-chunks/[name]-[hash]', legalComments: 'eof',
  define: { __RHEA_EMULATORS__: String(emulators) },
});
await writeFile(new URL('interest-build.json', output), JSON.stringify({ mode: emulators ? 'emulator' : 'production' }) + '\n');
const licenses = [];
for (const [name, path] of [
  ['Capacitor Core', 'node_modules/@capacitor/core/LICENSE'],
  ['Capacitor Community Bluetooth LE', 'node_modules/@capacitor-community/bluetooth-le/LICENSE'],
  ['tslib', 'node_modules/tslib/LICENSE.txt'],
]) licenses.push(`${name}\n${await readFile(new URL(path, root), 'utf8')}`);
await writeFile(new URL('THIRD_PARTY_LICENSES.txt', output), licenses.join('\n\n'));
async function size(directory) {
  let bytes = 0;
  for (const name of await readdir(directory)) {
    const file = new URL(name, directory); const info = await stat(file);
    bytes += info.isDirectory() ? await size(new URL(name+'/', directory)) : info.size;
  }
  return bytes;
}
console.log(`Web build: ${await size(output)} bytes (shared images included once).`);
