import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
test('built static output is complete, excludes internal package notes and old images', async () => {
  for (const file of ['index.html','app.html','shop.html','rhea-hero.html','legal.html','404.html','RHEA-3D.html']) await access(`dist/${file}`);
  await assert.rejects(access('dist/assets/images/website-paket/Einbindung.md'));
  await assert.rejects(access('dist/assets/images/products'));
  const images = await readdir('dist/assets/images/website-paket/bilder'); assert.equal(images.length, 8);
  const viewer = await readFile('dist/RHEA-3D.html', 'utf8');
  assert.doesNotMatch(viewer, /(?:src|href)=["']https?:/);
});
test('build mode guards and production chunks do not contain project emulator configuration', async () => {
  const marker = JSON.parse(await readFile('dist/interest-build.json', 'utf8'));
  assert.ok(['emulator','preview','production'].includes(marker.mode));
  const args = ['scripts/assert-production-build.mjs'];
  if (marker.mode === 'production') execFileSync(process.execPath, args);
  else assert.throws(() => execFileSync(process.execPath, args, { stdio: 'pipe' }));
  if (marker.mode === 'preview') execFileSync(process.execPath, [...args, '--preview']);
  if (marker.mode === 'production' || marker.mode === 'preview') {
    const directory = 'dist/assets/js/interest-chunks';
    const files = ['dist/assets/js/interest/ui.js', ...(await readdir(directory)).map(name => `${directory}/${name}`)];
    for (const file of files) {
      assert.doesNotMatch(await readFile(file, 'utf8'), /demo-only-key|demo-rhea-interest|http:\/\/127\.0\.0\.1:9099/);
    }
  }
});
