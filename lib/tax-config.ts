// GST rules for display. Mirrors ArdenBy_Backend/config/tax.js (the server decides what is charged;
// this only lets the summary show the same numbers instantly). A test keeps both in step.

// One switch: NEXT_PUBLIC_GST_MODE=exclusive flips the storefront; set GST_MODE the same on the API.
export const GST_MODE: 'inclusive' | 'exclusive' =
  String(process.env.NEXT_PUBLIC_GST_MODE || 'inclusive').toLowerCase() === 'exclusive' ? 'exclusive' : 'inclusive';

// Apparel slabs by the selling price of ONE piece (rupees, inclusive upper bound).
export const APPAREL_SLABS = [
  { maxUnitPrice: 2500, ratePct: 5 },
  { maxUnitPrice: Infinity, ratePct: 18 },
] as const;

// GST on the COD handling fee, percent (only added on top in exclusive mode).
export const COD_FEE_GST_PCT = 5;

export function rateForUnitPaise(unitPaise: number): number {
  const rupees = unitPaise / 100;
  const slab = APPAREL_SLABS.find((s) => rupees <= s.maxUnitPrice);
  return slab ? slab.ratePct : APPAREL_SLABS[APPAREL_SLABS.length - 1].ratePct;
}
