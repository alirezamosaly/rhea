import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
test('built static output is complete, excludes internal package notes and old images', async () => {
  for (const file of ['index.html','app.html','shop.html','rhea-hero.html','legal.html','404.html','RHEA-3D.html']) await access(`dist/${file}`);
  await assert.rejects(access('dist/assets/images/website-paket/Einbindung.md'));
  await assert.rejects(access('dist/assets/images/products'));
  const images = await readdir('dist/assets/images/website-paket/bilder'); assert.equal(images.length, 8);
  const wordmarks = await readdir('dist/assets/images/logos');
  assert.deepEqual(wordmarks.sort(), ['Schriftzug_BLAU.png', 'Schriftzug_GOLD.png'].sort());
  const achievementIcons = await readdir('dist/assets/images/achievements');
  assert.equal(achievementIcons.length, 26);
  assert.ok(achievementIcons.includes('geheim.png'));
  await assert.rejects(access('dist/assets/images/website-paket/Achievement Icons/README.md'));
  const viewer = await readFile('dist/RHEA-3D.html', 'utf8');
  assert.match(viewer, /<meta name="theme-color" content="#f7f5ed">/);
  assert.match(viewer, /--theme-color: #06171c/);
  assert.doesNotMatch(viewer, /(?:src|href)=["']https?:/);
  for (const page of ['index.html', 'app.html', 'shop.html', 'rhea-hero.html', 'legal.html']) {
    assert.match(await readFile(`dist/${page}`, 'utf8'), /class="brand-wordmark"/);
  }
});
test('app bundles the RHEA flower and its lifecycle controls instead of the Poppy illustration', async () => {
  const html = await readFile('dist/app.html', 'utf8');
  const app = await readFile('dist/assets/js/app.js', 'utf8');
  assert.match(html, /<rhea-flower id="hydration-flower">/);
  assert.match(html, /id="flower-sip-test"/);
  assert.match(html, /id="flower-time-test"/);
  assert.match(app, /customElements\.define\("rhea-flower"/);
  assert.doesNotMatch(html, /poppy/i);
});
test('public developer board ships with its isolated simulator in the production app', async () => {
  const html = await readFile('dist/app.html', 'utf8');
  const app = await readFile('dist/assets/js/app.js', 'utf8');
  const board = html.slice(html.indexOf('id="bottle-simulator"'), html.indexOf('id="community-view"'));
  assert.match(html, /data-view="debug"/);
  assert.match(board, /id="sim-storage-status"/);
  assert.match(board, /id="sim-sensor-rows"/);
  assert.match(board, /id="sim-bottle-reminder-state"/);
  assert.match(app, /rhea-bottle-simulator-v1/);
});
test('Google Analytics is a separate consent-gated production module', async () => {
  const consent = await readFile('dist/assets/js/legal-consent.js', 'utf8');
  const analytics = await readFile('dist/assets/js/analytics.js', 'utf8');
  assert.match(consent, /import\("\.\/analytics\.js"\)/);
  assert.doesNotMatch(consent, /G-ER4XPDKHV7|googletagmanager\.com/);
  assert.match(analytics, /G-ER4XPDKHV7/);
  assert.match(analytics, /drink-rhea\.info/);
  for (const page of ['index.html','app.html','shop.html','rhea-hero.html','legal.html']) {
    assert.match(await readFile(`dist/${page}`, 'utf8'), /<script type="module" src="assets\/js\/legal-consent\.js"><\/script>/);
  }
});
test('interest counter explains what is counted and where consented entries are stored', async () => {
  for (const page of ['index.html','shop.html']) {
    const html = await readFile(`dist/${page}`, 'utf8');
    assert.match(html, /aktive Interessenbekundungen, nicht Seitenaufrufe oder bloße Klicks/);
    assert.match(html, /Cloud Firestore \(Google, Region eur3\)/);
    assert.match(html, /Wenn du dein Interesse zurücknimmst, sinkt die Summe/);
  }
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
