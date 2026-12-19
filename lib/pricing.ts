// Single source of truth for cart / checkout pricing.
// Mirrors ArdenBy_Backend/utils/pricing.js — keep both in sync.
//
//   subtotal        = sum(price * qty)   (member + sale prices already applied, whole rupees)
//   taxableAmount   = subtotal - couponDiscount
//   shipping        = SHIPPING_FEE flat per order; free for an active KOVENIK member
//                     (TEMPORARY until Shiprocket; no minimum order value / threshold)
//   gst             = per line by price slab (lib/tax-config.ts); INCLUSIVE mode extracts it from the price,
//                     EXCLUSIVE mode adds it on top. Switch: NEXT_PUBLIC_GST_MODE (API: GST_MODE).
//   total           = taxableAmount + shipping (+ gst only in exclusive mode)
//   totalSavings    = productSavings (mrp - price) + couponDiscount

import { COD_FEE_GST_PCT, GST_MODE, rateForUnitPaise } from './tax-config';

export const SHIPPING_FEE = 49;
// Legacy base rate, kept for old read-outs; per-line rates live in tax-config.ts.
export const GST_RATE = 0.05;

// Cash on delivery (mirrors the backend): flat handling fee + GST on the fee, COD only
// while the goods value (after any coupon, before GST / shipping / the fee) is within
// the limit. The server enforces both; this is display and early feedback.
export const COD_FEE = 29;
export const COD_MAX_ORDER_VALUE = 3000;
export const COD_LIMIT_MESSAGE =
  'COD is available only for orders up to ₹3,000. Please choose online payment.';

type PricedItem = { price: number; mrp?: number; quantity: number };

// The coupon *rule* is what gets stored/shared — never a cart-specific amount.
// The discount is always derived from the current subtotal, so it cannot go stale.
export type CouponRule = {
  type: 'percentage' | 'flat';
  value: number;
  maxDiscount: number | null;
  minOrder: number;
};

// Builds a rule from the /api/coupons/validate response (`data.coupon` row).
export function couponRuleFromResponse(data: any): CouponRule | null {
  const c = data?.coupon ?? data?.data?.coupon;
  const type = String(c?.discount_type ?? '').toLowerCase();
  const value = Number(c?.discount_value);
  if ((type !== 'percentage' && type !== 'flat') || !Number.isFinite(value)) {
    return null;
  }
  const max = c?.max_discount;
  return {
    type,
    value,
    // 0 (the column default) and NULL both mean "no cap".
    maxDiscount:
      max === null || max === undefined || !(Number(max) > 0)
        ? null
        : Number(max),
    minOrder: Number(c?.min_order) || 0,
  };
}

// Mirrors ArdenBy_Backend/utils/pricing.js calculateCouponDiscount.
export function calculateCouponDiscount(
  rule: CouponRule,
  subtotal: number
): number {
  if (subtotal <= 0 || subtotal < rule.minOrder) return 0;
  let discount =
    rule.type === 'percentage' ? (subtotal * rule.value) / 100 : rule.value;
  if (rule.type === 'percentage' && rule.maxDiscount !== null) {
    discount = Math.min(discount, rule.maxDiscount);
  }
  return roundRupee(Math.max(0, Math.min(discount, subtotal)));
}

// The ONE rounding rule for customer-facing rupee amounts: whole rupees, half rounds up.
// Mirrors roundRupee in ArdenBy_Backend/utils/pricing.js.
export function roundRupee(value: number): number {
  return Math.round(Number.isFinite(value) ? value : 0);
}

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export const toPaise = (rupees: number): number => Math.round((Number.isFinite(Number(rupees)) ? Number(rupees) : 0) * 100);
const fromPaise = (paise: number): number => paise / 100;

// Splits `total` paise over `weights` so the parts add up exactly (largest remainder).
export function splitPaise(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const parts = exact.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index)
    .forEach(({ index }) => {
      if (left > 0) {
        parts[index] += 1;
        left -= 1;
      }
    });
  return parts;
}

export function gstOnPaise(netPaise: number, ratePct: number, mode: 'inclusive' | 'exclusive' = GST_MODE): number {
  return mode === 'exclusive'
    ? Math.round((netPaise * ratePct) / 100)
    : Math.round((netPaise * ratePct) / (100 + ratePct));
}

// Same maths as ArdenBy_Backend/utils/pricing.js calculateOrderTotals: integer paise, GST per line by
// the slab of one piece's price, each amount rounded once (half up), totals are sums of rounded parts.
export function calculateCartPricing(
  items: PricedItem[],
  coupon: CouponRule | number | null = null,
  // Active-member benefit that waives the shipping fee. The flag comes from the BACKEND
  // (/api/membership/my-pricing); this is display only, the server applies the real rule
  // when the order is created.
  options: { freeShipping?: boolean; cod?: boolean; mode?: 'inclusive' | 'exclusive' } = {}
) {
  const mode = options.mode ?? GST_MODE;
  const grossLines = items.map((item) => toPaise(item.price) * Math.max(0, Math.floor(item.quantity)));
  const subtotalPaise = grossLines.reduce((a, b) => a + b, 0);
  const subtotal = fromPaise(subtotalPaise);

  const productSavings = roundMoney(
    items.reduce(
      (sum, item) =>
        sum + Math.max(0, (item.mrp ?? item.price) - item.price) * item.quantity,
      0
    )
  );

  // A plain number is a legacy fixed amount (stored before rules were saved).
  const rawDiscount =
    coupon && typeof coupon === 'object'
      ? calculateCouponDiscount(coupon, subtotal)
      : Number(coupon) || 0;
  const discountPaise = Math.max(0, Math.min(toPaise(rawDiscount), subtotalPaise));
  const shares = splitPaise(discountPaise, grossLines);

  const lineTax = items.map((item, i) =>
    gstOnPaise(grossLines[i] - shares[i], rateForUnitPaise(toPaise(item.price)), mode)
  );
  const taxPaise = lineTax.reduce((a, b) => a + b, 0);
  const netPaise = subtotalPaise - discountPaise;

  const shippingPaise = subtotalPaise === 0 || options.freeShipping ? 0 : toPaise(SHIPPING_FEE);
  const codFeePaise = options.cod && subtotalPaise > 0 ? toPaise(COD_FEE) : 0;
  const codFeeTaxPaise = mode === 'exclusive' ? Math.round((codFeePaise * COD_FEE_GST_PCT) / 100) : 0;
  const addedTaxPaise = mode === 'exclusive' ? taxPaise : 0;
  // Never below zero, whatever the discounts (same rule as the server).
  const totalPaise = Math.max(0, netPaise + addedTaxPaise + shippingPaise + codFeePaise + codFeeTaxPaise);

  return {
    gstMode: mode,
    taxIncluded: mode === 'inclusive',
    subtotal,
    productSavings,
    discount: fromPaise(discountPaise),
    taxableAmount: fromPaise(netPaise),
    shipping: fromPaise(shippingPaise),
    gst: fromPaise(taxPaise),
    // COD stays available while the goods value (after coupon, before shipping / fees) is within the limit.
    codAvailable: fromPaise(netPaise) <= COD_MAX_ORDER_VALUE,
    codFee: fromPaise(codFeePaise),
    codFeeTax: fromPaise(codFeeTaxPaise),
    total: fromPaise(totalPaise),
    totalPaise,
    totalSavings: roundMoney(productSavings + fromPaise(discountPaise)),
  };
}
