import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveInterestConfig, INTEREST_CONFIG } from '../assets/js/interest/config.js';
import { validCount, interestChange, interestError } from '../assets/js/interest/model.js';
import { createInterestController } from '../assets/js/interest/controller.js';

const production = { enabled: true, firebase: { apiKey: 'public-key', authDomain: 'rhea-119bb.firebaseapp.com', appId: 'public-app-id', projectId: 'rhea-119bb' } };
test('configuration: production is limited to approved HTTPS domains; local tests cannot target production', () => {
  assert.equal(resolveInterestConfig(INTEREST_CONFIG, { hostname: 'drink-rhea.info', protocol: 'https:' }).mode, 'production');
  assert.equal(resolveInterestConfig(INTEREST_CONFIG, { hostname: 'drink-rhea.info', protocol: 'http:' }).mode, 'disabled');
  assert.equal(resolveInterestConfig(INTEREST_CONFIG, { hostname: 'unrelated.example', protocol: 'https:' }).mode, 'disabled');
  for (const hostname of ['127.0.0.1', 'localhost', '[::1]']) {
    assert.equal(resolveInterestConfig(production, { hostname, protocol: 'http:' }).mode, 'disabled');
    const config = resolveInterestConfig(production, { hostname, protocol: 'http:', buildMode: 'emulator' });
    assert.equal(config.mode, 'emulator'); assert.equal(config.firebase.projectId, 'demo-rhea-interest');
  }
  assert.equal(resolveInterestConfig(production, { hostname: 'drink-rhea.info', protocol: 'https:', buildMode: 'emulator' }).mode, 'disabled');
  assert.equal(resolveInterestConfig(production, { hostname: 'drink-rhea.info', protocol: 'https:' }).mode, 'production');
  for (const firebase of [{ ...production.firebase, apiKey: '' }, { ...production.firebase, appId: '<APP_ID>' }, { ...production.firebase, projectId: 'other' }]) {
    assert.equal(resolveInterestConfig({ ...production, firebase }, { hostname: 'drink-rhea.info', protocol: 'https:' }).mode, 'disabled');
  }
});
test('explicit preview mode and unapproved hosts cannot use production Firebase', () => {
  for (const hostname of ['drink-rhea.info','rhea-119bb--review-abcd.web.app','localhost']) {
    assert.equal(resolveInterestConfig(production, { hostname, protocol: 'https:', buildMode: 'preview' }).mode, 'disabled');
  }
  for (const hostname of ['rhea-119bb--review-abcd.web.app', 'unrelated.example']) {
    assert.equal(resolveInterestConfig(production, { hostname, protocol: 'https:', buildMode: 'production' }).mode, 'disabled');
  }
  assert.equal(resolveInterestConfig(production, { hostname: 'drink-rhea.info', protocol: 'https:', buildMode: 'invalid' }).mode, 'disabled');
});
test('model: one active entry per UID, idempotent desired states and valid counts', () => {
  assert.deepEqual(interestChange({ active: false, count: 9 }, true), { active: true, count: 10, changed: true });
  assert.deepEqual(interestChange({ active: true, count: 10 }, true), { active: true, count: 10, changed: false });
  assert.deepEqual(interestChange({ active: true, count: 10 }, false), { active: false, count: 9, changed: true });
  assert.deepEqual(interestChange({ active: false, count: 0 }, false), { active: false, count: 0, changed: false });
  for (const count of [-1, 0.5, NaN, Number.MAX_SAFE_INTEGER+1]) assert.equal(validCount({ schemaVersion: 1, count }), false);
  assert.throws(() => interestChange({ active: true, count: 0 }, false));
  assert.throws(() => interestChange({ active: false, count: Number.MAX_SAFE_INTEGER }, true));
  assert.equal(validCount({ schemaVersion: 2, count: 0 }), false);
});

const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture({ consented = false, config = { mode: 'emulator' }, session = null, storageFails = false, online = true } = {}) {
  const calls = [], renders = []; let countNext, ownNext, failCount;
  const backend = {
    subscribeCount(next, fail) { countNext = next; failCount = fail; calls.push('listen-count'); return () => calls.push('stop-count'); },
    subscribeOwn(uid, next) { ownNext = next; calls.push('listen-own'); return () => calls.push('stop-own'); },
    async session(create) { calls.push(`session:${create}`); return session ?? (create ? { uid: 'uid' } : null); },
    async setInterest(uid, active) { calls.push(`write:${active}`); return { active, changed: true, count: active ? 1 : 0 }; },
    async deleteIdentity() { calls.push('delete-identity'); },
  };
  const store = {
    has: () => consented,
    allow() { calls.push('consent'); if (storageFails) throw new Error('storage-unavailable'); consented = true; },
    remove() { calls.push('remove-consent'); consented = false; },
  };
  const controller = createInterestController({ config, consentStore: store, online, render: s => renders.push(s), createBackend: async () => { calls.push('backend'); return backend; } });
  return { controller, calls, renders, backend,
    count(value = 0, extra = {}) { countNext({ exists: true, data: { schemaVersion: 1, count: value }, fromCache: false, ...extra }); },
    own(value) { ownNext(value); }, fail(error) { failCount(error); } };
}
test('visit only subscribes to aggregate; no auth or write; explicit checkbox and click required', async () => {
  const f = fixture(); await f.controller.start(); f.count(12);
  assert.deepEqual(f.calls, ['backend', 'listen-count']);
  await f.controller.toggle(); assert.equal(f.calls.length, 2);
  f.controller.check(true); await f.controller.toggle();
  assert.deepEqual(f.calls.slice(2), ['consent', 'session:true', 'listen-own', 'write:true']);
  assert.equal(f.controller.snapshot().active, true);
  assert.equal(f.controller.snapshot().count, 12, 'aggregate changes only from server listener');
  assert.equal(f.controller.snapshot().tone, 'success');
});
test('double clicks are ignored while a transaction is pending', async () => {
  const f = fixture(); await f.controller.start(); f.count(); f.controller.check(true);
  let finish; f.backend.setInterest = () => { f.calls.push('write'); return new Promise(resolve => { finish = resolve; }); };
  const first = f.controller.toggle(); await tick(); await f.controller.toggle();
  assert.equal(f.calls.filter(c => c === 'write').length, 1);
  finish({ active: true }); await first;
});
test('returning visitor restores own entry before enabling action, without creating an account', async () => {
  const f = fixture({ consented: true, session: { uid: 'old' } });
  await f.controller.start(); f.count(1);
  assert.equal(f.controller.snapshot().ready, false);
  f.own(true); assert.equal(f.controller.snapshot().ready, true);
  await f.controller.toggle(); assert.ok(f.calls.includes('write:false'));
  assert.ok(f.calls.includes('session:false')); assert.ok(!f.calls.includes('consent'));
});
test('missing configuration and offline startup never load SDK or invent zero', async () => {
  for (const options of [{ config: { mode: 'disabled' } }, { online: false }]) {
    const f = fixture(options); await f.controller.start(); await f.controller.toggle();
    assert.deepEqual(f.calls, []); assert.equal(f.controller.snapshot().count, null); assert.equal(f.controller.snapshot().ready, false);
  }
});
test('cache, listener failure and offline transitions disable writes; retry reconnects', async () => {
  const f = fixture(); await f.controller.start(); f.count(99, { fromCache: true });
  assert.equal(f.controller.snapshot().count, null);
  f.count(3); f.count(99, { fromCache: true });
  assert.equal(f.controller.snapshot().ready, false, 'cached aggregate disables writes even if the OS still reports online');
  assert.equal(f.controller.snapshot().count, 3);
  f.count(3); f.controller.setOnline(false); f.controller.check(true); await f.controller.toggle();
  assert.equal(f.controller.snapshot().stale, true); assert.ok(!f.calls.includes('write:true'));
  f.controller.setOnline(true); await tick(); f.count(4);
  assert.equal(f.controller.snapshot().count, 4); assert.equal(f.controller.snapshot().ready, true);
  f.fail({ code: 'permission-denied' }); f.count(5);
  assert.equal(f.controller.snapshot().ready, false, 'fresh count does not hide a permission failure');
  await f.controller.start(); f.count(6); assert.equal(f.controller.snapshot().ready, true);
});
test('missing/invalid server aggregate is an error, never a fallback count', async () => {
  for (const snapshot of [{ exists: false }, { data: { count: -1, schemaVersion: 1 } }]) {
    const f = fixture(); await f.controller.start(); f.count(0, snapshot);
    assert.equal(f.controller.snapshot().count, null); assert.equal(f.controller.snapshot().tone, 'error');
  }
});
test('auth/provider, permissions and storage errors are visible without success', async () => {
  for (const code of ['auth/operation-not-allowed', 'permission-denied', 'unavailable', 'resource-exhausted']) {
    const f = fixture(); f.backend.session = async () => { throw { code }; };
    await f.controller.start(); f.count(); f.controller.check(true); await f.controller.toggle();
    assert.equal(f.controller.snapshot().tone, 'error'); assert.equal(f.controller.snapshot().active, false);
    assert.equal(f.controller.snapshot().message, interestError({ code }));
  }
  const f = fixture({ storageFails: true }); await f.controller.start(); f.count(); f.controller.check(true); await f.controller.toggle();
  assert.ok(!f.calls.includes('session:true')); assert.equal(f.controller.snapshot().tone, 'error');
  assert.match(f.controller.snapshot().message, /Browsereinstellungen/);
});
test('App Check is gated by feature consent; activation itself creates no auth and no interest', async () => {
  const f = fixture({ config: { mode: 'production', appCheckSiteKey: 'public-site-key' } });
  await f.controller.start(); assert.deepEqual(f.calls, []);
  f.controller.check(true); await f.controller.activate(); f.count();
  assert.ok(f.calls.includes('backend')); assert.ok(f.calls.includes('session:false')); assert.ok(!f.calls.includes('session:true'));
  assert.ok(!f.calls.some(c => c.startsWith('write:')));
  const broken = fixture({ config: { mode: 'production', appCheckSiteKey: 'key' }, storageFails: true });
  await broken.controller.start(); broken.controller.check(true); await broken.controller.activate();
  assert.equal(broken.controller.snapshot().tone, 'error'); assert.ok(!broken.calls.includes('backend'));
});
test('withdraw consent deletes active entry before auth account and local consent', async () => {
  const f = fixture({ consented: true, session: { uid: 'uid' } }); await f.controller.start(); f.count(1); f.own(true);
  await f.controller.forget();
  assert.deepEqual(f.calls.slice(-5), ['session:false', 'write:false', 'delete-identity', 'stop-own', 'remove-consent']);
  assert.equal(f.controller.snapshot().consented, false); assert.equal(f.controller.snapshot().active, false);
});
test('failed withdrawal preserves identity so retry remains possible', async () => {
  const f = fixture({ consented: true, session: { uid: 'uid' } }); await f.controller.start(); f.count(1); f.own(true);
  f.backend.setInterest = async () => { throw { code: 'unavailable' }; }; await f.controller.forget();
  assert.ok(!f.calls.includes('delete-identity')); assert.ok(!f.calls.includes('remove-consent'));
  assert.equal(f.controller.snapshot().consented, true); assert.equal(f.controller.snapshot().tone, 'error');
});
test('leaving page cleans listeners, ignores late callbacks and cancels writes waiting for auth', async () => {
  const f = fixture(); await f.controller.start(); f.count(2); f.controller.check(true);
  let finish; f.backend.session = () => new Promise(resolve => { finish = resolve; });
  const operation = f.controller.toggle(); f.controller.stop(); finish({ uid: 'uid' }); await operation;
  f.count(3); assert.equal(f.controller.snapshot().count, 2);
  assert.ok(f.calls.includes('stop-count')); assert.ok(!f.calls.includes('write:true'));
});
