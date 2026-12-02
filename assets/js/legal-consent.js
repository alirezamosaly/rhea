const CONSENT_KEY = "rhea-cookie-consent-v3";
let analyticsModulePromise;

function getConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch (error) {
    console.warn("Datenschutzauswahl kann nicht gelesen werden.", error);
    return null;
  }
}

async function syncAnalytics() {
  if (getConsent() !== "accepted") {
    if (analyticsModulePromise) (await analyticsModulePromise).disableAnalytics();
    return;
  }

  analyticsModulePromise ||= import("./analytics.js").catch(error => {
    analyticsModulePromise = undefined;
    throw error;
  });
  const analytics = await analyticsModulePromise;
  if (getConsent() === "accepted") await analytics.enableAnalytics();
  else analytics.disableAnalytics();
}

function showBanner() {
  if (document.querySelector(".cookie-banner")) return;
  const banner = document.createElement("aside");
  banner.className = "cookie-banner";
  banner.setAttribute("role", "dialog");
  banner.setAttribute("aria-label", "Datenschutzeinstellungen");
  banner.innerHTML = `
    <strong>Datenschutzeinstellungen</strong>
    <p>Optionale Nutzungsanalyse mit Google Analytics hilft uns, die Website zu verbessern. Dabei können Nutzungs- und Gerätedaten an Google übermittelt und Analyse-Cookies gesetzt werden. Ohne Zustimmung bleibt die Analyse ausgeschaltet; App-Daten bleiben lokal. Die Interessenfunktion hat eine separate Einwilligung.</p>
    <div class="cookie-banner-actions">
      <a href="legal.html#analytics">Mehr Informationen</a>
      <div>
        <button class="cookie-reject" type="button" data-consent="rejected">Nur notwendige</button>
        <button class="button button-green" type="button" data-consent="accepted">Analyse erlauben</button>
      </div>
    </div>
  `;
  document.body.appendChild(banner);

  banner.querySelectorAll("[data-consent]").forEach(button => button.addEventListener("click", async () => {
    const choice = button.dataset.consent;
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch (error) {
      console.warn("Datenschutzauswahl kann nicht gespeichert werden; Analytics bleibt deaktiviert.", error);
      banner.remove();
      return;
    }
    banner.remove();
    try {
      await syncAnalytics();
    } catch (error) {
      console.error("Google Analytics konnte nicht initialisiert werden.", error);
    }
  }));
}

function addSettingsControl() {
  const footer = document.querySelector(".site-footer");
  if (!footer) return;
  const button = document.createElement("button");
  button.className = "consent-settings";
  button.type = "button";
  button.textContent = "Datenschutzeinstellungen";
  button.addEventListener("click", () => {
    showBanner();
    document.querySelector(".cookie-banner button")?.focus();
  });
  footer.append(button);
}

addSettingsControl();
if (getConsent() === "accepted") {
  syncAnalytics().catch(error => console.error("Google Analytics konnte nicht initialisiert werden.", error));
} else if (getConsent() !== "rejected") {
  showBanner();
}

window.addEventListener("storage", event => {
  if (event.key !== CONSENT_KEY) return;
  if (event.newValue === "accepted") {
    syncAnalytics().catch(error => console.error("Google Analytics konnte nicht initialisiert werden.", error));
  } else {
    syncAnalytics().catch(error => console.error("Google Analytics konnte nicht deaktiviert werden.", error));
  }
});
