import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, onIdTokenChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, sendEmailVerification,
  sendPasswordResetEmail, signOut, updateProfile, deleteUser, getIdTokenResult } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, runTransaction, deleteDoc } from 'firebase/firestore';
import { INTEREST_CONFIG, resolveInterestConfig } from './interest/config.js';

const config = resolveInterestConfig(INTEREST_CONFIG, { hostname: location.hostname,
  protocol: location.protocol, buildMode: __RHEA_BUILD_MODE__ });
const dialog = document.querySelector('#account-dialog');
const form = document.querySelector('#account-form');
const status = document.querySelector('#account-status');
const guestKey = 'rhea-hydration-v1';
const key = uid => guestKey + ':' + uid;
let auth, db, current, admin = false, generation = 0, queue = Promise.resolve();
const notify = () => window.dispatchEvent(new CustomEvent('rhea-account', {
  detail: { uid: current?.uid, admin },
}));
const report = error => { status.textContent = error.message; };
document.querySelector('#account-open').onclick = () => dialog.showModal();
document.querySelector('#settings-account').onclick = () => {
  document.querySelector('#settings-modal').close(); dialog.showModal();
};
document.querySelector('#account-close').onclick = () => dialog.close();
form.onsubmit = event => event.preventDefault();
function actions(entries) {
  const container = document.querySelector('#account-actions');
  container.replaceChildren();
  for (const [label, action] of entries) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'button-secondary'; button.textContent = label;
    button.onclick = async () => {
      button.disabled = true;
      try { await action(); form.elements.password.value = ''; }
      catch (error) { report(error); } finally { button.disabled = false; }
    };
    container.append(button);
  }
}
function sync() {
  const user = current, token = generation;
  if (!user || !navigator.onLine) return Promise.resolve();
  const task = queue.then(async () => {
    if (token !== generation) return;
    const id = key(user.uid), baseKey = id + ':cloud';
    const local = localStorage.getItem(id), base = localStorage.getItem(baseKey);
    const ref = doc(db, 'users', user.uid);
    const result = await runTransaction(db, async tx => {
      const snap = await tx.get(ref);
      if (token !== generation) throw new Error('Konto gewechselt.');
      const remote = snap.data()?.state ?? null;
      if (local !== null && local !== base && remote !== local && remote !== base)
        throw new Error('Synchronisierungskonflikt: Lokale und Cloud-Daten bleiben erhalten. Bitte exportieren.');
      const state = local !== base && local !== null ? local : remote;
      const name = user.displayName || '';
      if (state !== null && (state !== remote || snap.data()?.name !== name)) tx.set(ref, { state, name });
      return state;
    });
    if (token !== generation || result === null) return;
    localStorage.setItem(baseKey, result);
    if (local !== result && localStorage.getItem(id) === local) {
      localStorage.setItem(id, result); notify();
    }
    status.textContent = 'Synchronisiert.';
  });
  queue = task.catch(report);
  return task;
}
function draw() {
  const u = current;
  const fields = form.elements;
  fields.email.parentElement.hidden = fields.password.parentElement.hidden = !!u;
  fields.nickname.parentElement.hidden = !u;
  fields.nickname.value = u?.displayName || '';
  document.querySelector('.profile-copy strong').textContent = u?.displayName || u?.email || 'Gast';
  document.querySelector('.profile-copy span').textContent = u ? 'Benutzerkonto' : 'Lokal gespeichert';
  if (!u) {
    actions([
      ['Anmelden', () => signInWithEmailAndPassword(auth, fields.email.value.trim(), fields.password.value)],
      ['Registrieren', async () => {
        const credential = await createUserWithEmailAndPassword(auth, fields.email.value.trim(), fields.password.value);
        await sendEmailVerification(credential.user); status.textContent = 'Bestätigungslink versendet.';
      }],
      ['Mit Google anmelden', () => signInWithPopup(auth, new GoogleAuthProvider())],
      ['Passwort zurücksetzen', async () => {
        await sendPasswordResetEmail(auth, fields.email.value.trim()); status.textContent = 'Wiederherstellung angefordert.';
      }],
    ]);
    return;
  }
  actions([
    ...(!u.emailVerified ? [['Bestätigungslink senden', async () => {
      await sendEmailVerification(u); status.textContent = 'Bestätigungslink versendet.';
    }]] : []),
    ['Profil speichern', async () => { await updateProfile(u, {displayName: fields.nickname.value.trim()}); draw(); await sync(); }],
    ['Synchronisieren', sync],
    ['Gastdaten übernehmen', async () => {
      await sync();
      const guest = localStorage.getItem(guestKey);
      if (!guest || localStorage.getItem(key(u.uid))) throw new Error('Übernahme nur in ein leeres Konto mit vorhandenen Gastdaten möglich.');
      localStorage.setItem(key(u.uid), guest); notify(); await sync();
    }],
    ['Daten exportieren', () => {
      const data = { uid: u.uid, email: u.email, name: u.displayName, state: JSON.parse(localStorage.getItem(key(u.uid))),
        lastSynced: JSON.parse(localStorage.getItem(key(u.uid) + ':cloud')),
        pendingAndResolvedEvents: JSON.parse(localStorage.getItem('rhea-device-events-v1:' + u.uid)) };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
      const link = document.createElement('a'); link.href = url; link.download = 'rhea-konto.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }],
    ['Abmelden', () => signOut(auth)],
    ['Konto löschen', async () => {
      if (!confirm('Konto und synchronisierte Daten unwiderruflich löschen?')) return;
      const token = await getIdTokenResult(u);
      if (Date.now() - Date.parse(token.authTime) > 240000) throw new Error('Bitte vor dem Löschen erneut anmelden.');
      ++generation;
      await queue;
      await deleteDoc(doc(db,'users',u.uid)); await deleteUser(u);
      localStorage.removeItem(key(u.uid)); localStorage.removeItem(key(u.uid)+':cloud');
      localStorage.removeItem('rhea-device-events-v1:' + u.uid);
    }],
  ]);
}
if (config.firebase) {
  const app = initializeApp(config.firebase, 'rhea-account');
  auth = getAuth(app); db = getFirestore(app);
  if (config.mode === 'emulator') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings:true});
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  onIdTokenChanged(auth, async user => {
    const token = ++generation;
    current = user; admin = false; notify(); draw();
    if (!user) return;
    try {
      const claims = (await getIdTokenResult(user)).claims;
      if (token !== generation) return;
      admin = claims.admin === true && claims.email_verified === true;
      notify(); await sync();
    } catch (error) { report(error); }
  });
  window.addEventListener('online', () => sync().catch(report));
  window.addEventListener('rhea-hydration-change', () => sync().catch(report));
} else status.textContent = 'Gastmodus. Anmeldung auf dieser Adresse nicht aktiviert.';
