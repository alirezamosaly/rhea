// Public Web-App configuration, never a service-account key or private login.
// The project owner fills the four public Firebase Web-App values, then enables.
export const INTEREST_CONFIG = Object.freeze({
  enabled: false,
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: 'rhea-119bb', // Existing project from .firebaserc.
    appId: '',
  },
  // Optional. A reCAPTCHA v3 site key requires App Check + privacy review first.
  // An additional explicit activation step prevents loading it on a mere visit.
  appCheckSiteKey: '',
});

export const EMULATOR_PROJECT_ID = 'demo-rhea-interest';
export function resolveInterestConfig(config, { hostname, protocol, emulatorBuild = false }) {
  const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
  if (emulatorBuild) {
    if (!loopback || !['http:', 'https:'].includes(protocol)) return { mode: 'disabled', reason: 'emulator-host' };
    return { mode: 'emulator', firebase: { apiKey: 'demo-only-key', projectId: EMULATOR_PROJECT_ID, authDomain: 'localhost', appId: 'demo-only-app' }, appCheckSiteKey: '' };
  }
  if (!config.enabled) return { mode: 'disabled', reason: 'not-configured' };
  if (loopback || protocol !== 'https:') return { mode: 'disabled', reason: 'local-production-blocked' };
  if (config.firebase?.projectId !== 'rhea-119bb' || ['apiKey','authDomain','appId'].some(key =>
    typeof config.firebase[key] !== 'string' || !config.firebase[key].trim() || /TODO|REPLACE|[<>]/i.test(config.firebase[key]))) {
    return { mode: 'disabled', reason: 'not-configured' };
  }
  return { mode: 'production', firebase: { ...config.firebase }, appCheckSiteKey: config.appCheckSiteKey || '' };
}
