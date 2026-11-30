(() => {
  const CART_KEY = "rhea-product-cart-v1";
  const PRICE_CENTS = 5000;
  const toast = document.querySelector("#product-toast");
  let toastTimer;

  function readStoredNumber(key, fallback = 0) {
    try {
      const value = Number(localStorage.getItem(key));
      return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
    } catch (error) {
      console.error("Rhea-Daten konnten nicht geladen werden.", error);
      return fallback;
    }
  }

  function writeStoredNumber(key, value) {
    try {
      localStorage.setItem(key, String(value));
      return true;
    } catch (error) {
      console.error("Rhea-Daten konnten nicht gespeichert werden.", error);
      showToast("Änderungen konnten nicht gespeichert werden. Bitte prüfe den Browserspeicher.");
      return false;
    }
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function renderCart() {
    const quantity = readStoredNumber(CART_KEY);
    document.querySelectorAll("[data-cart-count]").forEach(element => {
      element.textContent = String(quantity);
    });
    document.querySelectorAll("[data-cart-quantity]").forEach(element => {
      element.textContent = String(quantity);
    });
    document.querySelectorAll("[data-cart-total]").forEach(element => {
      element.textContent = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(PRICE_CENTS * quantity / 100);
    });
  }

  const quantityInput = document.querySelector("#quantity");
  const galleryImage = document.querySelector('#product-gallery-image');
  document.querySelectorAll('[data-gallery-src]').forEach(button => {
    button.addEventListener('click', () => {
      if (!galleryImage) return;
      galleryImage.src = button.dataset.gallerySrc;
      galleryImage.alt = button.dataset.galleryAlt;
      document.querySelectorAll('[data-gallery-src]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    });
  });
  function setQuantity(value) {
    if (!quantityInput) return 1;
    const quantity = Math.min(9, Math.max(1, Math.round(Number(value) || 1)));
    quantityInput.value = String(quantity);
    return quantity;
  }

  if (quantityInput) {
    quantityInput.addEventListener("change", () => setQuantity(quantityInput.value));
    document.querySelectorAll("[data-quantity-step]").forEach(button => {
      button.addEventListener("click", () => setQuantity(Number(quantityInput.value) + Number(button.dataset.quantityStep)));
    });
  }

  const cartDialog = document.querySelector("#cart-dialog");
  document.querySelectorAll("[data-add-cart]").forEach(button => {
    button.addEventListener("click", () => {
      const current = readStoredNumber(CART_KEY);
      const next = Math.min(99, current + setQuantity(quantityInput?.value));
      if (writeStoredNumber(CART_KEY, next)) {
        renderCart();
        if (cartDialog && !cartDialog.open) cartDialog.showModal();
      }
    });
  });

  document.querySelectorAll("[data-open-cart]").forEach(button => {
    button.addEventListener("click", () => {
      if (cartDialog && !cartDialog.open) cartDialog.showModal();
    });
  });
  document.querySelectorAll("[data-close-cart]").forEach(button => button.addEventListener("click", () => cartDialog?.close()));
  if (cartDialog) {
    cartDialog.addEventListener("click", event => {
      if (event.target === cartDialog) cartDialog.close();
    });
  }
  document.querySelectorAll("[data-demo-checkout]").forEach(button => {
    button.addEventListener("click", () => showToast("Demo-Kasse: Es wurde keine Bestellung ausgelöst und nichts berechnet."));
  });
  window.addEventListener("storage", event => {
    if (event.key === CART_KEY) renderCart();
  });

  renderCart();
})();
