import { INTEREST_CONFIG, resolveInterestConfig } from './config.js';
import { createInterestController } from './controller.js';

const panels = [...document.querySelectorAll('[data-interest-panel]')];
if (panels.length) {
  const config = resolveInterestConfig(INTEREST_CONFIG, {
    hostname: location.hostname, protocol: location.protocol,
    buildMode: typeof __RHEA_BUILD_MODE__ === 'undefined' ? 'production' : __RHEA_BUILD_MODE__,
  });
  const key = `rhea-interest-consent-v1:${config.firebase?.projectId || 'disabled'}`;
  const consentStore = {
    has() { try { return localStorage.getItem(key) === 'accepted'; } catch { return false; } },
    allow() { try { localStorage.setItem(key, 'accepted'); } catch { throw new Error('storage-unavailable'); } },
    remove() { localStorage.removeItem(key); },
  };
  const render = state => panels.forEach(panel => {
    panel.querySelector('[data-interest-total]').textContent = state.count === null ? '—' : new Intl.NumberFormat('de-DE').format(state.count);
    const button = panel.querySelector('[data-interest]');
    button.disabled = state.pending || state.unavailable || !state.online ||
      (state.requiresActivation ? !state.checked : !state.ready || (!state.active && !state.checked && !state.consented));
    button.setAttribute('aria-pressed', String(state.active));
    button.textContent = state.pending ? 'Bitte warten …' : state.requiresActivation ? 'Interessenfunktion aktivieren'
      : state.active ? 'Interesse zurücknehmen' : 'Interesse bekunden';
    const status = panel.querySelector('[data-interest-status]');
    status.textContent = state.message; status.dataset.tone = state.tone;
    const checkbox = panel.querySelector('[data-interest-consent]');
    checkbox.disabled = state.unavailable || state.pending || state.consented;
    checkbox.checked = state.checked || state.consented;
    panel.querySelector('[data-interest-stale]').hidden = !state.stale;
    panel.querySelector('[data-interest-retry]').hidden = state.unavailable || state.requiresActivation || state.pending || state.ready;
    const forget = panel.querySelector('[data-interest-forget]');
    forget.hidden = !state.consented || state.unavailable; forget.disabled = state.pending || !state.online;
    const testNotice = panel.querySelector('[data-interest-emulator]');
    testNotice.hidden = config.mode !== 'emulator';
  });
  const controller = createInterestController({
    config, consentStore, render, online: navigator.onLine,
    createBackend: async resolved => (await import('./firebase-adapter.js')).createFirebaseBackend(resolved),
  });
  panels.forEach(panel => {
    panel.querySelector('[data-interest-consent]').addEventListener('change', event => controller.check(event.target.checked));
    panel.querySelector('[data-interest]').addEventListener('click', () => {
      const action = controller.snapshot().requiresActivation ? controller.activate() : controller.toggle();
      void action.catch(() => {}); // Operational errors are rendered by the controller.
    });
    panel.querySelector('[data-interest-retry]').addEventListener('click', () => void controller.start());
    panel.querySelector('[data-interest-forget]').addEventListener('click', async () => {
      await controller.forget();
      // Unload reCAPTCHA and its refresh timers after withdrawing this consent.
      if (config.appCheckSiteKey && !controller.snapshot().consented) location.reload();
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') controller.stop(); else void controller.start();
  });
  window.addEventListener('pagehide', () => controller.stop());
  window.addEventListener('pageshow', event => { if (event.persisted) void controller.start(); });
  window.addEventListener('online', () => controller.setOnline(true));
  window.addEventListener('offline', () => controller.setOnline(false));
  void controller.start();
}
