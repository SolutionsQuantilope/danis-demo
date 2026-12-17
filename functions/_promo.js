// Game reward: points from stomped crabs earn a rebate on the pastries (never on delivery).
// Single source for the tiers: /api/products sends them to the browser, /api/orders applies them.
export const PROMO = { points: 100, tiers: [{ crabs: 3, pct: 5 }, { crabs: 6, pct: 10 }] };

export function discountFor(crabs, subtotal) {
  const n = Math.floor(Number(crabs)) || 0;
  const pct = PROMO.tiers.reduce((best, t) => (n >= t.crabs && t.pct > best ? t.pct : best), 0);
  return Math.floor((subtotal * pct) / 500) * 5; // rounded down to a multiple of 5 FCFA
}
