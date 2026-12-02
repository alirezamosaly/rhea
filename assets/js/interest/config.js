// Public Web-App configuration, never a service-account key or private login.
// Read from the existing registered Web-App on 2026-12-01.
export const INTEREST_CONFIG = Object.freeze({
  enabled: true,
  firebase: {
    apiKey: 'AIzaSyCyixmHZlAClh5zz9ecaZSLVStqRxntZRc',
    authDomain: 'rhea-119bb.firebaseapp.com',
    projectId: 'rhea-119bb', // Existing project from .firebaserc.
    appId: '1:669540813166:web:5cb60a0e789ff4abdd197f',
    measurementId: 'G-ER4XPDKHV7',
  },
  productionHosts: ['drink-rhea.info', 'rhea-119bb.web.app', 'rhea-119bb.firebaseapp.com'],
  // Optional. A reCAPTCHA v3 site key requires App Check + privacy review first.
  // An additional explicit activation step prevents loading it on a mere visit.
  appCheckSiteKey: '',
});

export const EMULATOR_PROJECT_ID = 'demo-rhea-interest';
export function resolveInterestConfig(config, { hostname, protocol, buildMode = 'production' }) {
  const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
  // Compile-time guard removes demo configuration from preview/production bundles.
  if ((typeof __RHEA_BUILD_MODE__ === 'undefined' || __RHEA_BUILD_MODE__ === 'emulator') && buildMode === 'emulator') {
    if (!loopback || !['http:', 'https:'].includes(protocol)) return { mode: 'disabled', reason: 'emulator-host' };
    return { mode: 'emulator', firebase: { apiKey: 'demo-only-key', projectId: EMULATOR_PROJECT_ID, authDomain: 'localhost', appId: 'demo-only-app' }, appCheckSiteKey: '' };
  }
  if (buildMode !== 'production') return { mode: 'disabled', reason: buildMode === 'preview' ? 'preview' : 'build-mode' };
  if (!config.enabled) return { mode: 'disabled', reason: 'not-configured' };
  if (loopback || protocol !== 'https:') return { mode: 'disabled', reason: 'local-production-blocked' };
  const allowedHosts = config.productionHosts || INTEREST_CONFIG.productionHosts;
  if (!allowedHosts.includes(hostname)) return { mode: 'disabled', reason: 'unapproved-host' };
  if (config.firebase?.projectId !== 'rhea-119bb' || ['apiKey','authDomain','appId'].some(key =>
    typeof config.firebase[key] !== 'string' || !config.firebase[key].trim() || /TODO|REPLACE|[<>]/i.test(config.firebase[key]))) {
    return { mode: 'disabled', reason: 'not-configured' };
  }
  return { mode: 'production', firebase: { ...config.firebase }, appCheckSiteKey: config.appCheckSiteKey || '' };
}
