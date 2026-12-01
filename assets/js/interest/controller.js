import { validCount, interestError } from './model.js';

export function createInterestController({ config, createBackend, consentStore, render, online = true }) {
  let backendPromise, backend, stopCount, stopOwn;
  let generation = 0, running = false;
  let countReady = false, identityReady = false, failed = false;
  const state = {
    count: null, active: false, pending: false, ready: false, stale: false,
    consented: consentStore.has(), checked: false, online,
    requiresActivation: false, unavailable: config.mode === 'disabled',
    message: 'Der Zähler wird geladen …', tone: '',
  };
  const emit = () => render({ ...state });
  const updateReady = () => { state.ready = countReady && identityReady && !failed && state.online; };
  function error(error) {
    failed = true;
    state.ready = false; state.stale = state.count !== null;
    state.message = interestError(error); state.tone = 'error'; emit();
  }
  function cleanup() { stopCount?.(); stopOwn?.(); stopCount = stopOwn = undefined; }
  function subscribeOwn(uid, token) {
    stopOwn?.();
    stopOwn = backend.subscribeOwn(uid, active => {
      if (running && token === generation) { state.active = active; identityReady = true; updateReady(); emit(); }
    }, failure => { if (running && token === generation) error(failure); });
  }
  async function start() {
    if (state.pending) return;
    cleanup(); running = true; const token = ++generation;
    countReady = identityReady = failed = false;
    state.ready = false; state.tone = ''; state.unavailable = config.mode === 'disabled';
    if (state.unavailable) {
      state.count = null;
      state.message = config.reason === 'preview'
        ? 'Vorschau: Die Interessenfunktion ist deaktiviert. Es werden keine produktiven Daten verändert.'
        : config.reason === 'local-production-blocked'
        ? 'Die lokale Vorschau verbindet sich nicht mit dem produktiven Zähler. Für Tests bitte den Emulator verwenden.'
        : 'Die Interessenfunktion wird noch eingerichtet. Die Website und App kannst du bereits nutzen.';
      emit(); return;
    }
    if (!state.online) { state.stale = state.count !== null; error(new Error('offline')); return; }
    state.requiresActivation = Boolean(config.appCheckSiteKey && !state.consented);
    if (state.requiresActivation) {
      state.message = 'Diese optionale Funktion verwendet reCAPTCHA. Bitte vor der Aktivierung die Datenschutzhinweise lesen.';
      emit(); return;
    }
    state.message = 'Der Zähler wird geladen …'; emit();
    try {
      backendPromise ||= createBackend(config);
      backend = await backendPromise;
      if (!running || token !== generation) return;
      stopCount = backend.subscribeCount(snapshot => {
        if (!running || token !== generation) return;
        if (snapshot.fromCache) {
          countReady = false; updateReady();
          if (state.count === null && !failed && !state.pending) state.message = 'Noch kein bestätigter Zählerstand. Prüfe die Verbindung oder versuche es erneut.';
          state.stale = state.count !== null; emit(); return;
        }
        if (!snapshot.exists) { error(new Error('interest/missing-counter')); return; }
        if (!validCount(snapshot.data)) { error(new Error('interest/invalid-counter')); return; }
        state.count = snapshot.data.count; countReady = true; updateReady(); state.stale = !state.online || failed;
        if (!failed && !state.pending && state.tone !== 'success') { state.message = 'Unverbindlich und ohne sichtbare Registrierung. Keine Bestellung.'; state.tone = ''; }
        emit();
      }, failure => { if (running && token === generation) error(failure); });
      // Restore only a previously requested session. Never register page visitors.
      if (state.consented) {
        const user = await backend.session(false);
        if (!running || token !== generation) return;
        if (user) subscribeOwn(user.uid, token);
        else { state.active = false; identityReady = true; updateReady(); emit(); }
      } else { state.active = false; identityReady = true; updateReady(); emit(); }
    } catch (failure) { if (running && token === generation) { backendPromise = null; error(failure); } }
  }
  function check(checked) { state.checked = Boolean(checked); emit(); }
  async function activate() {
    if (state.pending || !state.checked || !state.online || state.unavailable) return;
    try {
      consentStore.allow(); state.consented = true; state.requiresActivation = false;
      await start();
    } catch (failure) { error(failure); }
  }
  async function toggle() {
    if (!running || !state.ready || state.pending || !state.online) return;
    if (!state.active && !state.checked && !state.consented) return;
    const token = generation, desired = !state.active;
    state.pending = true; state.message = desired ? 'Dein Interesse wird gespeichert …' : 'Dein Interesse wird zurückgenommen …'; emit();
    try {
      if (!state.consented) { consentStore.allow(); state.consented = true; }
      const user = await backend.session(true);
      if (!user) throw new Error('interest/invalid-user');
      // If the page was left while auth was pending, don't initiate a new write.
      if (!running || token !== generation) return;
      subscribeOwn(user.uid, token);
      const result = await backend.setInterest(user.uid, desired);
      if (!running || token !== generation) return;
      state.active = result.active;
      state.message = result.active ? 'Danke! Dein Interesse wurde gespeichert.' : 'Dein Interesse wurde zurückgenommen.';
      state.tone = 'success';
    } catch (failure) { if (running && token === generation) error(failure); }
    finally { if (token === generation) { state.pending = false; emit(); } }
  }
  async function forget() {
    if (!running || state.pending || !state.consented || !backend || !state.online) return;
    const token = generation; state.pending = true; state.message = 'Deine Interessenbekundung und Kennung werden entfernt …'; emit();
    try {
      const user = await backend.session(false);
      if (!running || token !== generation) return;
      if (user) {
        await backend.setInterest(user.uid, false);
        await backend.deleteIdentity();
      }
      if (!running || token !== generation) return;
      stopOwn?.(); stopOwn = undefined; consentStore.remove();
      state.active = state.consented = state.checked = false;
      state.message = user ? 'Interessenbekundung und anonyme Kennung wurden entfernt.'
        : 'Die lokale Einwilligung wurde entfernt. Ohne die frühere Kennung können alte Einträge nicht mehr zugeordnet werden.';
      state.tone = 'success';
      if (config.appCheckSiteKey) {
        cleanup(); state.ready = false; state.requiresActivation = true; state.count = null;
      }
    } catch (failure) { if (running && token === generation) error(failure); }
    finally { if (token === generation) { state.pending = false; emit(); } }
  }
  function stop() { running = false; generation++; cleanup(); state.pending = false; state.ready = false; }
  function setOnline(value) {
    state.online = Boolean(value);
    if (!state.online) { state.ready = false; state.stale = state.count !== null; state.message = 'Du bist offline. Es wurde keine neue Interessenbekundung bestätigt.'; state.tone = 'error'; emit(); }
    else if (!state.pending) void start();
  }
  return { start, stop, check, activate, toggle, forget, setOnline, snapshot: () => ({ ...state }) };
}
