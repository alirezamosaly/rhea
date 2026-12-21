import { build, transform } from 'esbuild';
import { readFile, writeFile, mkdir, cp, readdir, stat, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import './generate-protocol.mjs';
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
if (process.argv.includes('--emulators') && process.argv.includes('--preview')) throw new Error('Choose exactly one build mode');
const mode = process.argv.includes('--emulators') ? 'emulator' : process.argv.includes('--preview') ? 'preview' : 'production';
await mkdir(output, { recursive: true });
// Copy an explicit allowlist; firmware, test data and development tools never ship.
for (const name of ['index.html', 'app.html', 'shop.html', 'rhea-hero.html', 'legal.html', '404.html']) {
  await cp(new URL(name, root), new URL(name, output));
}
// Ship only approved product/achievement assets and theme-aware wordmarks, not the package notes.
// Clean generated images so superseded assets cannot linger.
const imageDirectory = resolve(fileURLToPath(new URL('assets/images/', output)));
if (!imageDirectory.startsWith(resolve(fileURLToPath(output)) + sep)) throw new Error('Invalid image output path');
await rm(imageDirectory, { recursive: true, force: true });
await mkdir(new URL('assets/images/logos/', output), { recursive: true });
for (const name of ['Schriftzug_BLAU.png', 'Schriftzug_GOLD.png']) {
  await cp(new URL(`assets/images/logos/${name}`, root), new URL(`assets/images/logos/${name}`, output));
}
await cp(new URL('assets/images/website-paket/bilder/', root), new URL('assets/images/website-paket/bilder/', output), { recursive: true });
const achievementPackage = new URL('assets/images/website-paket/Achievement Icons/', root);
const achievementManifest = JSON.parse(await readFile(new URL('achievements.json', achievementPackage), 'utf8'));
const achievementIconPaths = [
  ...achievementManifest.achievements.map(achievement => achievement.png),
  achievementManifest.lockedIcon.png,
];
if (achievementManifest.achievements.length !== 25 || achievementIconPaths.length !== 26 ||
    achievementIconPaths.some(path => !/^png\/(?:\d{2}-[a-z0-9-]+|geheim)\.png$/.test(path)) ||
    new Set(achievementIconPaths).size !== achievementIconPaths.length) {
  throw new Error('Invalid achievement icon manifest');
}
await mkdir(new URL('assets/images/achievements/', output), { recursive: true });
for (const path of achievementIconPaths) {
  const name = path.slice('png/'.length);
  await cp(new URL(path, achievementPackage), new URL(`assets/images/achievements/${name}`, output));
}
await cp(new URL('assets/images/website-paket/RHEA-3D.html', root), new URL('RHEA-3D.html', output));
await mkdir(new URL('assets/images/website-paket/', output), { recursive: true });
await cp(new URL('assets/images/website-paket/RHEA-Docking-Explosionsansicht.glb', root), new URL('assets/images/website-paket/RHEA-Docking-Explosionsansicht.glb', output));
await mkdir(new URL('assets/js/', output), { recursive: true });
await cp(new URL('assets/js/cad-viewer.js', root), new URL('assets/js/cad-viewer.js', output));
await mkdir(new URL('assets/css/', output), { recursive: true });
for (const name of await readdir(new URL('assets/css/', root))) {
  const result = await transform(await readFile(new URL(`assets/css/${name}`, root), 'utf8'), { loader: 'css', minify: true });
  await writeFile(new URL(`assets/css/${name}`, output), result.code);
}
await cp(new URL('assets/rhea-landing/', root), new URL('assets/rhea-landing/', output), { recursive: true });
await build({
  entryPoints: {
    'assets/js/app': 'assets/js/app.js',
    'assets/js/product': 'assets/js/product.js',
    'assets/js/theme': 'assets/js/theme.js',
    'assets/js/ble/rhea-ble.bundle': 'assets/js/ble/index.js',
  },
  bundle: true, minify: true, format: 'iife', target: 'es2022', outdir: 'dist', legalComments: 'eof',
});
await build({
  entryPoints: {
    'assets/js/legal-consent': 'assets/js/legal-consent.js',
    'assets/js/analytics': 'assets/js/analytics.js',
  },
  bundle: true, minify: true, format: 'esm', target: 'es2022', outdir: 'dist', legalComments: 'eof',
  external: ['./analytics.js'],
});
// Separate ESM entry: Firebase/Auth/App Check are lazy chunks, never app dependencies.
const chunkDirectory = resolve(fileURLToPath(new URL('assets/js/interest-chunks/', output)));
const outputDirectory = resolve(fileURLToPath(output));
if (!chunkDirectory.startsWith(outputDirectory + sep)) throw new Error('Invalid build chunk directory');
await rm(chunkDirectory, { recursive: true, force: true });
await build({
  entryPoints: { 'assets/js/interest/ui': 'assets/js/interest/ui.js', 'assets/js/account': 'assets/js/account.js' },
  bundle: true, minify: true, format: 'esm', splitting: true, target: 'es2022',
  outdir: 'dist', chunkNames: 'assets/js/interest-chunks/[name]-[hash]', legalComments: 'eof',
  define: { __RHEA_BUILD_MODE__: JSON.stringify(mode) },
});
const sourceFiles = ['app.html', 'assets/js/ble/ui.js', 'assets/js/ble/lights.js', 'assets/js/ble/protocol.js'];
const sourceHash = createHash('sha256');
for (const name of sourceFiles) sourceHash.update(await readFile(new URL(name, root)));
await writeFile(new URL('interest-build.json', output), JSON.stringify({ mode, sourceHash: sourceHash.digest('hex') }) + '\n');
const licenses = [];
for (const [name, path] of [
  ['Capacitor Core', 'node_modules/@capacitor/core/LICENSE'],
  ['Capacitor Community Bluetooth LE', 'node_modules/@capacitor-community/bluetooth-le/LICENSE'],
  ['tslib', 'node_modules/tslib/LICENSE.txt'],
  ['Firebase JavaScript SDK (Apache-2.0 / protobuf BSD-3-Clause)', 'docs/licenses/FIREBASE_LICENSE.txt'],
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
