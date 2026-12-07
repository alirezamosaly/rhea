(() => {
  const STORAGE_KEY = "rhea-color-mode";
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');

  function readTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  }

  function applyTheme(theme, persist = false) {
    root.dataset.theme = theme;
    if (meta) meta.content = theme === "dark" ? "#06171c" : "#f7f5ed";
    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
      const isDark = theme === "dark";
      button.setAttribute("aria-pressed", String(isDark));
      button.setAttribute("aria-label", `Zum ${isDark ? "Hellmodus" : "Dunkelmodus"} wechseln`);
      button.title = `Zum ${isDark ? "Hellmodus" : "Dunkelmodus"} wechseln`;
      const icon = button.querySelector(".theme-toggle-icon");
      const label = button.querySelector(".theme-toggle-label");
      if (icon) icon.textContent = isDark ? "☀" : "☾";
      if (label) label.textContent = isDark ? "Hellmodus" : "Dunkelmodus";
    });

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch (error) {
        console.warn("Die Farbauswahl konnte nicht gespeichert werden.", error);
      }
    }
  }

  const initialTheme = readTheme();
  applyTheme(initialTheme);

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme(root.dataset.theme === "dark" ? "dark" : "light");
    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
      button.addEventListener("click", () => {
        applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
      });
    });
  }, { once: true });

  window.addEventListener("storage", event => {
    if (event.key === STORAGE_KEY) applyTheme(event.newValue === "dark" ? "dark" : "light");
  });
})();
