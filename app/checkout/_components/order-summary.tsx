'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, ChevronDown, Headset, Loader2, Lock, RotateCcw, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { formatINR } from '@/lib/format';
import type { CartItem } from '@/types';
import { cdnImage } from '@/lib/cdn-image';
import { MEMBER_COUPON_MESSAGE } from '@/features/cart/use-cart-coupon';

export type SummaryPricing = {
  /** Sum of MRP x qty. */
  mrpTotal: number;
  /** Savings from KOVENIK membership (already inside the item prices). */
  memberSavings: number;
  /** Other MRP savings (sale price) that are not membership. */
  saleSavings: number;
  memberTier?: string | null;
  /** MRP total minus savings (= sum of item prices). */
  subtotal: number;
  discount: number;
  shipping: number;
  gst: number;
  /** True when the GST is already inside the prices (the default). */
  taxIncluded: boolean;
  /** COD handling fee including its GST; 0 for prepaid orders. */
  codFee: number;
  total: number;
  itemCount: number;
  totalSavings: number;
  /** Cash on delivery with advance: what is paid now and what is left for delivery. */
  advance?: { advance: number; balance: number } | null;
};

export type PromoControls = {
  couponCode: string | null;
  applying: boolean;
  error: string;
  apply: (code: string) => Promise<boolean>;
  remove: () => void;
  clearError: () => void;
  /** Active member: coupons cannot be combined with the membership discount. */
  blockedForMember?: boolean;
};

const itemKey = (i: CartItem) => `${i.productId}-${i.size}-${i.color}`;
const itemsLabel = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

function PromoField({ promo }: { promo: PromoControls }) {
  const [code, setCode] = useState('');
  const submit = async () => {
    if (await promo.apply(code)) setCode('');
  };

  if (promo.blockedForMember) {
    return (
      <div>
        <span className="ck-field-label">Promo code</span>
        <p className="ck-total-note">{MEMBER_COUPON_MESSAGE}</p>
      </div>
    );
  }

  if (promo.couponCode) {
    return (
      <div className="ck-promo-applied" role="status">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Check className="ck-ico-s ck-green" aria-hidden /> {promo.couponCode}
          <span style={{ fontWeight: 400 }}>applied</span>
        </span>
        <button type="button" onClick={promo.remove} aria-label="Remove coupon" className="ck-link" style={{ minWidth: 44, textDecoration: 'none' }}>
          <X className="ck-ico-s" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="ck-promo">
        <label>
          <span className="ck-field-label">Promo code</span>
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              if (promo.error) promo.clearError();
            }}
            onKeyDown={(e) => {
              // Inside the checkout <form>: Enter applies the code, it must not place the order.
              if (e.key === 'Enter') {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder="Enter code"
            aria-label="Promo code"
            autoComplete="off"
            aria-invalid={Boolean(promo.error)}
            aria-describedby={promo.error ? 'promo-error' : undefined}
            className="ck-input"
          />
        </label>
        <button type="button" onClick={() => void submit()} disabled={promo.applying || !code.trim()} className="ck-apply">
          {promo.applying ? <Loader2 className="ck-ico-s animate-spin" aria-label="Applying" /> : 'Apply'}
        </button>
      </div>
      {promo.error && (
        <p id="promo-error" role="alert" className="ck-promo-error">
          {promo.error}
        </p>
      )}
    </div>
  );
}

function Line({ label, value, tone, strong }: { label: string; value: string; tone?: 'green'; strong?: boolean }) {
  return (
    <div className="ck-line" data-tone={tone} data-strong={strong || undefined}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function PriceLines({ pricing, couponCode }: { pricing: SummaryPricing; couponCode: string | null }) {
  return (
    <dl className="ck-lines" aria-live="polite">
      <Line label="Bag total (MRP)" value={formatINR(pricing.mrpTotal)} />
      {pricing.memberSavings > 0 && (
        <Line label="KOVENIK member savings" value={`−${formatINR(pricing.memberSavings)}`} tone="green" />
      )}
      {pricing.saleSavings > 0 && <Line label="Discount on MRP" value={`−${formatINR(pricing.saleSavings)}`} tone="green" />}
      <Line label="Subtotal" value={formatINR(pricing.subtotal)} strong />
      {pricing.discount > 0 && (
        <Line label={`Coupon${couponCode ? ` (${couponCode})` : ''}`} value={`−${formatINR(pricing.discount)}`} tone="green" />
      )}
      <Line label="Shipping" value={pricing.shipping === 0 ? 'FREE' : formatINR(pricing.shipping)} />
      <Line label={pricing.taxIncluded ? 'GST (included in prices)' : 'GST'} value={formatINR(pricing.gst)} />
      {pricing.codFee > 0 && <Line label="COD handling fee (incl. GST)" value={formatINR(pricing.codFee)} />}
    </dl>
  );
}

export function PlaceOrderButton({
  label,
  busy,
  total,
  showTotal = true,
  disabled = false,
  className = '',
}: {
  label: string;
  busy: boolean;
  total: number;
  showTotal?: boolean;
  /** e.g. the browser is offline */
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button type="submit" form="checkout-form" disabled={busy || disabled} aria-busy={busy} className={`ck-cta ${className}`}>
      {busy ? <Loader2 className="ck-ico-s animate-spin" aria-hidden /> : <Lock className="ck-ico-s" aria-hidden />}
      <span style={{ whiteSpace: 'nowrap' }}>{label}</span>
      {!busy && showTotal && (
        <>
          <span aria-hidden>·</span>
          <span>{formatINR(total)}</span>
        </>
      )}
    </button>
  );
}

export function TrustRow({ className = '' }: { className?: string }) {
  return (
    <ul className={`ck-trust ${className}`} aria-label="Our promises">
      <li><ShieldCheck aria-hidden /> Secure payments</li>
      <li><RotateCcw aria-hidden /> 7-day easy returns</li>
      <li><Headset aria-hidden /> Customer support</li>
    </ul>
  );
}

/** Terms line shown under Place order (also reused above the mobile pay bar). */
export function Terms({ className = '' }: { className?: string }) {
  return (
    <p className={`ck-terms ${className}`}>
      By placing your order you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
    </p>
  );
}

/**
 * One summary for every screen size. Desktop: always open, sticky in the right column.
 * Mobile: collapsible card shown first and open by default.
 */
export function OrderSummary({
  items,
  pricing,
  couponCode,
  promo,
  cta,
}: {
  items: CartItem[];
  pricing: SummaryPricing;
  couponCode: string | null;
  promo: PromoControls;
  cta: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <section aria-labelledby="summary-heading" className="ck-panel">
      <div className="ck-sum-head ck-lg-up">
        <h2 id="summary-heading" className="ck-h">Order summary</h2>
        <span className="ck-sum-count">{itemsLabel(pricing.itemCount)}</span>
      </div>

      <h2 className="ck-lg-down" style={{ margin: 0 }}>
        <button
          type="button"
          className="ck-sum-toggle"
          aria-expanded={open}
          aria-controls="ck-summary-body"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="ck-sum-toggle-label">
            <ShoppingBag className="ck-ico-s" aria-hidden />
            {open ? 'Hide' : 'Show'} order summary
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="ck-sum-total-sm">{formatINR(pricing.total)}</span>
            <ChevronDown className="ck-chev" aria-hidden />
          </span>
        </button>
      </h2>

      <div id="ck-summary-body" className="ck-collapse" data-open={open}>
        <div className="ck-sum-in">
          <ul className="ck-items">
            {items.map((item) => {
              const lineMrp = (item.mrp || 0) * item.quantity;
              const linePrice = item.price * item.quantity;
              const meta = [item.size, item.color && String(item.color), `Qty ${item.quantity}`].filter(Boolean).join(' · ');
              return (
                <li key={itemKey(item)} className="ck-item">
                  <span className="ck-thumb">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img loading="lazy" decoding="async" src={cdnImage(item.image, 160)} alt="" />
                    ) : (
                      <ShoppingBag className="ck-ico-s" aria-hidden />
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p className="ck-item-name">{item.name}</p>
                    <p className="ck-item-meta">{meta}</p>
                    {item.quantity > 1 && <p className="ck-item-meta">{formatINR(item.price)} each</p>}
                  </div>
                  <div className="ck-item-price">
                    <b>
                      <span className="sr-only">Line total </span>
                      {formatINR(linePrice)}
                    </b>
                    {lineMrp > linePrice && (
                      <s>
                        <span className="sr-only">MRP </span>
                        {formatINR(lineMrp)}
                      </s>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <PromoField promo={promo} />
          <PriceLines pricing={pricing} couponCode={couponCode} />

          <div className="ck-total">
            <p className="ck-total-label">Total payable</p>
            <p className="ck-total-amt" aria-live="polite" aria-atomic="true">
              <span className="sr-only">Total payable </span>
              {formatINR(pricing.total)}
            </p>
            <p className="ck-total-note">
              {pricing.taxIncluded ? `Inclusive of all taxes (GST ${formatINR(pricing.gst)})` : `Includes GST of ${formatINR(pricing.gst)}`}
            </p>
            {pricing.advance && (
              <dl className="ck-advance-rows" aria-label="How you pay">
                <div data-strong="true">
                  <dt>Pay now (advance)</dt>
                  <dd>{formatINR(pricing.advance.advance)}</dd>
                </div>
                <div>
                  <dt>Pay on delivery</dt>
                  <dd>{formatINR(pricing.advance.balance)}</dd>
                </div>
              </dl>
            )}
          </div>

          {pricing.totalSavings > 0 && (
            <p className="ck-save">
              You save {formatINR(pricing.totalSavings)} on this order
            </p>
          )}

          <div className="ck-pay-wrap ck-lg-up">{cta}</div>
          <Terms className="ck-lg-up" />

          <div className="ck-trust-in">
            <TrustRow />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Mobile bottom bar: total on the left, Place order on the right. */
export function StickyPayBar({
  total,
  label,
  busy,
  disabled = false,
  payNow = null,
}: {
  total: number;
  label: string;
  busy: boolean;
  disabled?: boolean;
  /** Cash on delivery with advance: the amount paid now (the rest is paid on delivery). */
  payNow?: number | null;
}) {
  return (
    <div className="ck-dock">
      <div className="ck-dock-total">
        <small>{payNow != null ? `Pay now · total ${formatINR(total)}` : 'Total payable'}</small>
        <strong aria-live="polite" aria-atomic="true">{formatINR(payNow ?? total)}</strong>
      </div>
      <PlaceOrderButton label={label} busy={busy} total={total} showTotal={false} disabled={disabled} />
    </div>
  );
}
