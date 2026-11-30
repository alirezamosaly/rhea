import { getApps, initializeApp } from 'firebase/app';
import { doc, initializeFirestore, memoryLocalCache, onSnapshot } from 'firebase/firestore';
import { ENTRIES_COLLECTION, STATS_COLLECTION } from './model.js';
import { setOwnInterest } from './transaction.js';

export async function createFirebaseBackend(config) {
  const name = `rhea-interest-${config.mode}`;
  const app = getApps().find(item => item.name === name) || initializeApp(config.firebase, name);
  if (config.appCheckSiteKey) {
    // Called only after explicit feature activation/consent, never on a new visit.
    const { initializeAppCheck, ReCaptchaV3Provider } = await import('firebase/app-check');
    initializeAppCheck(app, { provider: new ReCaptchaV3Provider(config.appCheckSiteKey), isTokenAutoRefreshEnabled: true });
  }
  const db = initializeFirestore(app, { localCache: memoryLocalCache() });
  if (config.mode === 'emulator') {
    const { connectFirestoreEmulator } = await import('firebase/firestore');
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  let authPromise;
  function authSession() {
    authPromise ||= (async () => {
      const sdk = await import('firebase/auth');
      const auth = sdk.initializeAuth(app, { persistence: [sdk.indexedDBLocalPersistence, sdk.browserLocalPersistence] });
      if (config.mode === 'emulator') sdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      await auth.authStateReady();
      return { sdk, auth };
    })();
    return authPromise;
  }
  return {
    subscribeCount(next, error) {
      return onSnapshot(doc(db, STATS_COLLECTION, 'public'), { includeMetadataChanges: true }, snapshot => next({
        exists: snapshot.exists(), data: snapshot.data(), fromCache: snapshot.metadata.fromCache,
      }), error);
    },
    async session(create = false) {
      const { sdk, auth } = await authSession();
      if (!auth.currentUser && create) await sdk.signInAnonymously(auth);
      return auth.currentUser ? { uid: auth.currentUser.uid } : null;
    },
    subscribeOwn(uid, next, error) {
      return onSnapshot(doc(db, ENTRIES_COLLECTION, uid), { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.metadata.fromCache) next(snapshot.exists());
      }, error);
    },
    setInterest: (uid, desired) => setOwnInterest(db, uid, desired),
    async deleteIdentity() {
      const { sdk, auth } = await authSession();
      if (auth.currentUser) await sdk.deleteUser(auth.currentUser);
    },
  };
}
