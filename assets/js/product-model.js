export const PRODUCT_VARIANTS = Object.freeze({
  black: { label: 'Midnight Black', image: 'assets/images/website-paket/bilder/rhea-schwarz-frontal.webp', alt: 'RHEA Smart Bottle in Schwarz mit farbigem Lichtring' },
  white: { label: 'Weiß', image: 'assets/images/website-paket/bilder/rhea-weiss-frontal.webp', alt: 'RHEA Smart Bottle mit weißem Deckel und weißem Elektronikmodul' },
});

export function restoreCart(raw, legacyQuantity) {
  const quantity = Number.isSafeInteger(legacyQuantity) && legacyQuantity >= 0 ? legacyQuantity : 0;
  try {
    const data = JSON.parse(raw);
    if (data && ['black','white'].every(key => Number.isSafeInteger(data[key]) && data[key] >= 0)
      && data.black + data.white === quantity) return { black: data.black, white: data.white };
  } catch { /* Preserve the previous quantity even if variant metadata is missing. */ }
  return { black: quantity, white: 0 };
}

export function addToCart(cart, variant, amount) {
  if (!Object.hasOwn(PRODUCT_VARIANTS, variant) || !Number.isInteger(amount) || amount < 1 || amount > 9) throw new Error('Invalid cart addition');
  const total = cart.black + cart.white;
  return { ...cart, [variant]: cart[variant] + Math.max(0, Math.min(amount, 99-total)) };
}
