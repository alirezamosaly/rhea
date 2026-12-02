import { getApps, initializeApp } from "firebase/app";
import { getAnalytics, isSupported, setAnalyticsCollectionEnabled } from "firebase/analytics";
import { INTEREST_CONFIG } from "./interest/config.js";

let analytics;
let initializing;
let requested = false;

export async function enableAnalytics() {
  requested = true;
  if (analytics) {
    setAnalyticsCollectionEnabled(analytics, true);
    return;
  }
  if (initializing) return initializing;

  initializing = (async () => {
    const { firebase, productionHosts } = INTEREST_CONFIG;
    if (location.protocol !== "https:" || !productionHosts.includes(location.hostname)) {
      console.info("Google Analytics ist außerhalb der freigegebenen HTTPS-Produktionsdomains deaktiviert.");
      return;
    }
    if (!(await isSupported()) || !requested) return;
    const app = getApps().find(item => item.name === "[DEFAULT]") || initializeApp(firebase);
    analytics = getAnalytics(app);
    if (!requested) {
      setAnalyticsCollectionEnabled(analytics, false);
      return;
    }
    setAnalyticsCollectionEnabled(analytics, true);
  })().finally(() => {
    initializing = undefined;
  });
  return initializing;
}

export function disableAnalytics() {
  requested = false;
  if (analytics) setAnalyticsCollectionEnabled(analytics, false);
}
