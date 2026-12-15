import { PRODUCT_VARIANTS, restoreCart, addToCart } from './product-model.js';

(() => {
  const CART_KEY = "rhea-product-cart-v1";
  const VARIANT_CART_KEY = 'rhea-product-cart-variants-v1';
  const PRICE_CENTS = 5000;
  const toast = document.querySelector("#product-toast");
  let toastTimer;
  let selectedVariant = 'black';

  function readCart() {
    let raw = null;
    try { raw = localStorage.getItem(VARIANT_CART_KEY); } catch { /* Legacy reader handles unavailable storage. */ }
    return restoreCart(raw, readStoredNumber(CART_KEY));
  }
  function saveCart(cart) {
    const previous = readCart();
    try { localStorage.setItem(VARIANT_CART_KEY, JSON.stringify(cart)); }
    catch { showToast('Der Demo-Warenkorb konnte nicht gespeichert werden.'); return false; }
    if (writeStoredNumber(CART_KEY, cart.black + cart.white)) return true;
    try { localStorage.setItem(VARIANT_CART_KEY, JSON.stringify(previous)); } catch { /* Keep the legacy quantity as source of truth. */ }
    return false;
  }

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
    const cart = readCart(), quantity = cart.black + cart.white;
    const items = document.querySelector('[data-cart-items]');
    if (items) {
      const rows = Object.entries(cart).filter(([, amount]) => amount > 0).map(([id, amount]) => {
        const variant = PRODUCT_VARIANTS[id], row = document.createElement('div'); row.className = 'cart-item';
        const image = document.createElement('img'); image.src = variant.image; image.alt = '';
        const description = document.createElement('div'), title = document.createElement('strong'), detail = document.createElement('span'), price = document.createElement('strong');
        title.textContent = 'RHEA Smart Bottle'; detail.textContent = `${variant.label} · ${amount} Stück`;
        price.textContent = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(PRICE_CENTS * amount / 100);
        description.append(title, detail); row.append(image, description, price); return row;
      });
      if (!rows.length) { const empty = document.createElement('p'); empty.textContent = 'Dein Demo-Warenkorb ist noch leer.'; rows.push(empty); }
      items.replaceChildren(...rows);
    }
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
  const zoomDialog = document.querySelector('#gallery-zoom');
  galleryImage?.addEventListener('click', () => { const image = document.querySelector('#gallery-zoom-image'); image.src = galleryImage.src; image.alt = galleryImage.alt; zoomDialog.showModal(); });
  document.querySelector('#gallery-zoom-close')?.addEventListener('click', () => zoomDialog.close());
  zoomDialog?.addEventListener('click', event => { if (event.target === zoomDialog) zoomDialog.close(); });
  const viewer = document.querySelector('[data-product-viewer]');
  const viewerButton = document.querySelector('[data-load-viewer]');
  const viewerFrame = document.querySelector('#viewer-frame');
  document.querySelector('#cad-open')?.addEventListener('click', event => {
    const panel = document.querySelector('#cad-view'), opening = panel.hidden;
    panel.hidden = !opening;
    event.target.setAttribute('aria-expanded', String(opening));
    event.target.textContent = opening ? 'Docking-Baugruppe schließen' : 'Docking-Baugruppe öffnen';
    if (opening && !panel.dataset.loaded) {
      panel.dataset.loaded = 'true';
      const script = document.createElement('script');
      script.type = 'module';
      script.src = 'assets/js/cad-viewer.js';
      script.onerror = () => { panel.dataset.loaded = ''; document.querySelector('#cad-status').textContent = '3D konnte nicht geladen werden. Die Produktbilder bleiben verfügbar.'; };
      document.body.append(script);
    }
  });
  const thumbnails = [...document.querySelectorAll('[data-gallery-src]')];
  function showGallery(source, alt) {
    if (!galleryImage) return;
    galleryImage.src = source; galleryImage.alt = alt;
    galleryImage.dataset.view = Object.values(PRODUCT_VARIANTS).some(variant => variant.image === source) ? 'product' : 'detail';
    thumbnails.forEach(item => item.setAttribute('aria-pressed', String(item.dataset.gallerySrc === source)));
  }
  function selectVariant(id, updateImage = true) {
    if (!Object.hasOwn(PRODUCT_VARIANTS, id)) return;
    selectedVariant = id;
    if (viewer && !viewerFrame.hidden) viewer.src = `RHEA-3D.html#${id}`;
    document.querySelectorAll('[data-variant]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.variant === id)));
    if (updateImage) showGallery(PRODUCT_VARIANTS[id].image, PRODUCT_VARIANTS[id].alt);
  }
  document.querySelectorAll('[data-variant]').forEach(button => button.addEventListener('click', () => selectVariant(button.dataset.variant)));
  viewerButton?.addEventListener('click', () => {
    const opening = viewerFrame.hidden;
    viewerFrame.hidden = !opening;
    if (opening) viewer.src = `RHEA-3D.html#${selectedVariant}`;
    else viewer.removeAttribute('src');
    viewerButton.setAttribute('aria-expanded', String(opening));
    viewerButton.textContent = opening ? '3D-Ansicht schließen' : '3D-Ansicht starten';
  });
  if (viewer) window.addEventListener('message', event => {
    if (event.source === viewer.contentWindow && event.data?.type === 'rhea-viewer-variant') selectVariant(event.data.variant);
  });
  document.querySelectorAll('[data-gallery-src]').forEach(button => {
    button.addEventListener('click', () => {
      showGallery(button.dataset.gallerySrc, button.dataset.galleryAlt);
      const id = button.dataset.galleryVariant || (button.dataset.gallerySrc === PRODUCT_VARIANTS.black.image ? 'black' : null);
      if (id) selectVariant(id, false);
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
      const current = readCart();
      const next = addToCart(current, selectedVariant, setQuantity(quantityInput?.value));
      if (saveCart(next)) {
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
    if (event.key === CART_KEY || event.key === VARIANT_CART_KEY || event.key === null) renderCart();
  });

  renderCart();
})();
