import test from 'node:test';
import assert from 'node:assert/strict';
const origin = 'http://127.0.0.1:5000';
test('Firebase Hosting keeps direct pages, old bookmarks and reload URLs reachable', async () => {
  for (const [path, title] of [['/', 'Hydration is Overpowered.'], ['/app', 'Rhea'], ['/shop', 'Produktkonzept'], ['/legal', 'Datenschutz'], ['/rhea-hero', 'Produktvisualisierungen'], ['/RHEA-3D', '3D-Ansicht']]) {
    for (const suffix of path === '/' ? [''] : ['', '/', '.html']) {
      const response = await fetch(origin+path+suffix);
      assert.equal(response.status, 200, path+suffix);
      assert.ok((await response.text()).includes(title), path+suffix);
    }
  }
  for (const path of ['/index', '/index.html']) {
    const response = await fetch(origin+path); assert.equal(new URL(response.url).pathname, '/');
  }
  const missing = await fetch(origin+'/nonexistent-page'); assert.equal(missing.status, 404);
});
test('all built local HTML assets exist and excluded pictures are unused', async () => {
  for (const path of ['/', '/app', '/shop', '/legal', '/rhea-hero']) {
    const html = await (await fetch(origin+path)).text();
    assert.doesNotMatch(html, /assets\/images\/(?:products|renders|design|neue(?:%20| )bilder)\//);
    if (!['/','/shop'].includes(path)) assert.doesNotMatch(html, /interest\/ui\.js/);
    for (const [, reference] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (!reference.startsWith('assets/')) continue;
      const response = await fetch(new URL(reference, origin)); assert.equal(response.status, 200, reference);
    }
  }
});
