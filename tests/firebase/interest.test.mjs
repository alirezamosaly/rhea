import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp } from 'firebase/firestore';
import { initializeApp, deleteApp, getApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously, deleteUser, linkWithCredential, EmailAuthProvider } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { setOwnInterest } from '../../assets/js/interest/transaction.js';
import { createFirebaseBackend } from '../../assets/js/interest/firebase-adapter.js';

const projectId = 'demo-rhea-interest';
const stats = db => doc(db, 'rheaInterestStats/public');
const entry = (db, uid) => doc(db, 'rheaInterestEntries', uid);
let env;
before(async () => {
  // Fail closed rather than silently testing a production endpoint.
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
  env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080, rules: await readFile('firestore.rules', 'utf8') } });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => setDoc(stats(context.firestore()), { schemaVersion: 1, count: 0, updatedAt: Timestamp.now() }));
});
const userDb = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
test('account ownership and verified developer claims', async () => {
  const account = (uid, claims = {}) => env.authenticatedContext(uid, {firebase:{sign_in_provider:'password'}, ...claims}).firestore();
  const mine = doc(account('a'), 'users/a');
  await assertSucceeds(setDoc(mine, {state:'{}', name:'A'}));
  await assertFails(updateDoc(mine, {admin:true}));
  await assertFails(getDoc(doc(account('b'), 'users/a')));
  await assertFails(getDoc(doc(userDb('a'), 'users/a')));
  await assertFails(getDoc(doc(account('a'), 'developer/test')));
  await assertFails(getDoc(doc(account('a', {admin:true,email_verified:false}), 'developer/test')));
  await assertSucceeds(getDoc(doc(account('a', {admin:true,email_verified:true}), 'developer/test')));
});
async function count() {
  let value;
  await env.withSecurityRulesDisabled(async ctx => { value = (await getDoc(stats(ctx.firestore()))).data().count; });
  return value;
}
function forged(db, uid, delta, data = { schemaVersion: 1, createdAt: serverTimestamp() }, operation = 'create') {
  const batch = writeBatch(db);
  if (operation === 'delete') batch.delete(entry(db, uid)); else batch.set(entry(db, uid), data);
  batch.update(stats(db), { count: delta, updatedAt: serverTimestamp() }); return batch.commit();
}
test('public only sees aggregate; own direct read allowed; enumeration and foreign reads forbidden', async () => {
  const publicDb = env.unauthenticatedContext().firestore(), alice = userDb('alice');
  await assertSucceeds(getDoc(stats(publicDb)));
  await assertSucceeds(getDoc(entry(alice, 'alice')));
  await assertFails(getDoc(entry(publicDb, 'alice')));
  await assertFails(getDoc(entry(alice, 'bob')));
  await assertFails(getDocs(collection(alice, 'rheaInterestEntries')));
  await assertFails(getDocs(collection(publicDb, 'rheaInterestStats')));
  await assertFails(getDoc(doc(alice, 'unrelated/private')));
});
test('real transaction: opt-in, repeat, withdrawal, repeat withdrawal and renewed timestamp', async () => {
  const db = userDb('alice');
  assert.deepEqual(await setOwnInterest(db, 'alice', true), { active: true, changed: true, count: 1 });
  const first = (await getDoc(entry(db, 'alice'))).data().createdAt;
  assert.ok(first instanceof Timestamp);
  assert.equal((await setOwnInterest(db, 'alice', true)).changed, false); assert.equal(await count(), 1);
  assert.equal((await setOwnInterest(db, 'alice', false)).count, 0);
  assert.equal((await getDoc(entry(db, 'alice'))).exists(), false);
  assert.equal((await setOwnInterest(db, 'alice', false)).changed, false); assert.equal(await count(), 0);
  await setOwnInterest(db, 'alice', true);
  assert.ok((await getDoc(entry(db, 'alice'))).data().createdAt.toMillis() >= first.toMillis());
});
test('atomic concurrency: different UIDs count exactly once; same UID requests deduplicate', async () => {
  const uids = ['one','two','three','four'];
  await Promise.all(uids.map(uid => setOwnInterest(userDb(uid), uid, true).catch(error => { throw new Error(`Concurrent opt-in ${uid}: ${error.message}`); })));
  assert.equal(await count(), uids.length);
  await Promise.all([setOwnInterest(userDb('same'), 'same', true), setOwnInterest(userDb('same'), 'same', true)]);
  assert.equal(await count(), uids.length+1);
  await Promise.all(uids.map(uid => setOwnInterest(userDb(uid), uid, false)));
  assert.equal(await count(), 1);
  await env.withSecurityRulesDisabled(async ctx => assert.equal((await getDocs(collection(ctx.firestore(), 'rheaInterestEntries'))).size, 1));
  await Promise.all([setOwnInterest(userDb('same'), 'same', false), setOwnInterest(userDb('same'), 'same', false)]);
  assert.equal(await count(), 0);
});
test('counter and entries cannot be changed independently, anonymously, or on another UID', async () => {
  const db = userDb('alice'), publicDb = env.unauthenticatedContext().firestore();
  await assertFails(updateDoc(stats(db), { count: 1, updatedAt: serverTimestamp() }));
  await assertFails(setDoc(entry(db, 'alice'), { schemaVersion: 1, createdAt: serverTimestamp() }));
  await assertFails(forged(publicDb, 'alice', 1));
  await assertFails(forged(db, 'bob', 1));
  await setOwnInterest(userDb('bob'), 'bob', true);
  await assertFails(forged(db, 'bob', 0, undefined, 'delete'));
  await assertFails(deleteDoc(entry(userDb('bob'), 'bob')));
  await assertFails(deleteDoc(stats(db)));
  assert.equal(await count(), 1);
});
test('forged +/- amounts, fields, versions, timestamps and existing entry updates are denied', async () => {
  const db = userDb('alice');
  for (const delta of [0, 2, -1, .5, 9007199254740992]) await assertFails(forged(db, 'alice', delta));
  for (const data of [{ schemaVersion: 2, createdAt: serverTimestamp() }, { schemaVersion: 1 }, { schemaVersion: 1, createdAt: Timestamp.fromMillis(0) }, { schemaVersion: 1, createdAt: serverTimestamp(), email: 'forbidden' }]) {
    await assertFails(forged(db, 'alice', 1, data));
  }
  const batch = writeBatch(db); batch.set(entry(db,'alice'), { schemaVersion: 1, createdAt: serverTimestamp() });
  batch.update(stats(db), { count: 1, updatedAt: serverTimestamp(), extra: true }); await assertFails(batch.commit());
  const wrongTime = writeBatch(db); wrongTime.set(entry(db,'alice'), { schemaVersion: 1, createdAt: serverTimestamp() });
  wrongTime.update(stats(db), { count: 1, updatedAt: Timestamp.fromMillis(0) }); await assertFails(wrongTime.commit());
  await setOwnInterest(db, 'alice', true);
  await assertFails(updateDoc(entry(db, 'alice'), { createdAt: serverTimestamp() }));
  await assertFails(forged(db, 'alice', -1, undefined, 'delete'));
  assert.equal(await count(), 1);
});
test('missing aggregate cannot be created by visitors; malformed aggregate is not silently repaired', async () => {
  const db = userDb('alice');
  await env.withSecurityRulesDisabled(ctx => deleteDoc(stats(ctx.firestore())));
  await assertFails(setDoc(stats(db), { schemaVersion: 1, count: 0, updatedAt: serverTimestamp() }));
  await assert.rejects(setOwnInterest(db,'alice',true), /missing-counter/);
  await env.withSecurityRulesDisabled(ctx => setDoc(stats(ctx.firestore()), { schemaVersion: 1, count: -1, updatedAt: Timestamp.now() }));
  await assert.rejects(setOwnInterest(db,'alice',true), /invalid-counter/);
});
test('actual anonymous Authentication emulator identity writes and withdraws with same UID', async () => {
  const app = initializeApp({ projectId, apiKey: 'demo-only-key', appId: 'demo-only-app' }, 'anonymous-integration-test');
  try {
    const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);
    assert.equal(auth.currentUser, null);
    const { user } = await signInAnonymously(auth); assert.equal(user.isAnonymous, true);
    await setOwnInterest(db, user.uid, true); assert.equal(await count(), 1);
    await setOwnInterest(db, user.uid, false); assert.equal(await count(), 0); await deleteUser(user);
  } finally { await deleteApp(app); }
});
test('interest adapter never deletes an existing non-anonymous account', async () => {
  const backend = await createFirebaseBackend({ mode: 'emulator', firebase: { projectId, apiKey: 'demo-only-key', appId: 'demo-only-app' } });
  await backend.session(true);
  const app = getApp('rhea-interest-emulator'), auth = getAuth(app);
  try {
    await linkWithCredential(auth.currentUser, EmailAuthProvider.credential('local-adapter-test@example.test', 'local-test-password-only'));
    assert.equal(auth.currentUser.isAnonymous, false);
    await assert.rejects(backend.deleteIdentity(), /nonanonymous-session/);
    assert.ok(auth.currentUser, 'existing account stays signed in');
    await deleteUser(auth.currentUser);
  } finally { await deleteApp(app); }
});
