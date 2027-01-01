'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CircleAlert,
  Check,
  ChevronDown,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { useCartStore } from '@/store/cart-store';
import { useDeliveryWindow } from '@/hooks/use-delivery-window';
import { useMemberCartItems } from '@/hooks/use-member-pricing';
import { MemberBadge } from '@/components/membership/member-badge';
import { MEMBER_COUPON_MESSAGE, useCartCoupon } from '@/features/cart/use-cart-coupon';
import { useStockAvailability } from '@/features/cart/use-stock-availability';
import { useHomeProducts } from '@/hooks/use-home-products';
import {
  calculateCartPricing,
  roundRupee,
  SHIPPING_FEE,
} from '@/lib/pricing';
import { formatINR } from '@/lib/format';
import { productPath } from '@/lib/product-path';
import type { CartItem } from '@/types';
import { cdnImage } from '@/lib/cdn-image';

const RED = 'text-ds-signal';
// CHANGE: muted green for savings (replaces red on savings text)
const GREEN = 'text-[#1a7f4b]';

const CARD = 'rounded-2xl bg-[#E5E5E5]';
// CHANGE: banners - light neutral fill, 1px #eee border, 6px radius, thin 3px red left border
const BANNER = 'rounded-md border border-[#E5E5E5] border-l-[3px] border-l-ds-signal bg-[#E5E5E5]';

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]';
// CHANGE: stepper buttons sit inside overflow-hidden, so the outline is drawn inward
const stepFocus =
  'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0A0A0A]';

// Below this many units the row shows "Only N left".
const LOW_STOCK = 5;
// Estimated delivery window, in days from today (placeholder until Shiprocket gives real ETAs).
const UNDO_MS = 5000;

// "RED" / "dark brown & cream" -> "Red" / "Dark Brown & Cream"; sizes stay upper-case.
const tidyColour = (value: string) =>
  value.trim().toLowerCase().replace(/(^|[\s/&-])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
const tidySize = (value: string) => value.trim().toUpperCase();

/**
 * Shows an amount that eases to its new value (~250 ms). The visible number is aria-hidden;
 * a hidden live region announces only the final figure, once.
 */
function AnimatedAmount({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    if (reduce || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 250);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(origin + (value - origin) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      from.current = value;
    };
  }, [value, reduce]);

  return (
    <>
      <span aria-hidden="true" className={className}>
        {formatINR(Number.isInteger(value) ? Math.round(shown) : shown)}
      </span>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {formatINR(value)}
      </span>
    </>
  );
}

const lineKey = (item: CartItem) =>
  `${item.productId}-${item.variantId}-${item.size}-${item.color}`;

// Same key the store uses to identify a cart line.
const stockKey = (item: CartItem) =>
  `${item.productId}-${item.size}-${item.color}`;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="kv-condensed text-[15px] tracking-[0.08em] text-[#6B6B6B]">
      {children}
    </p>
  );
}

/** Temporary shipping rule: flat fee for everyone, free for an active member (decided by the server). */
function ShippingNote({ free }: { free: boolean }) {
  return (
    <div className={`px-4 py-4 sm:px-6 ${BANNER}`}>
      <div className="flex items-center gap-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-ds-signal">
          {free ? <Check className="h-4 w-4" strokeWidth={2.5} /> : <Truck className="h-4 w-4" strokeWidth={1.75} />}
        </span>
        <p className="min-w-0 text-sm font-normal text-[#6B6B6B]">
          {free ? (
            <>
              <span className="font-bold text-[#0A0A0A]">Free shipping on this order.</span>{' '}
              <span className="text-[#6B6B6B]">KOVENIK MEMBER benefit.</span>
            </>
          ) : (
            <>
              <span className="font-bold text-[#0A0A0A]">Flat {formatINR(SHIPPING_FEE)} shipping</span> on this order.{' '}
              <Link href="/membership" className={`rounded-sm font-bold text-[#0A0A0A] underline underline-offset-2 transition-colors duration-150 hover:text-ds-signal ${focusRing}`}>
                KOVENIK members ship free
              </Link>
              .
            </>
          )}
        </p>
      </div>
    </div>
  );
}

/** Members: what the membership saves on this bag. Everyone else: what joining would save. */
function MemberSavingsBanner({
  tier,
  memberSavings,
  joinSavings,
}: {
  tier: string | null;
  memberSavings: number;
  joinSavings: number;
}) {
  const shell = `flex items-center gap-4 px-4 py-4 sm:px-6 ${BANNER}`;

  if (tier) {
    if (memberSavings <= 0) return null;
    return (
      <div className={shell}>
        <MemberBadge size={26} />
        <p className="text-sm font-normal text-[#6B6B6B]">
          <span className="font-bold text-[#0A0A0A]">Member Savings</span> on this order are{' '}
          <strong className="font-medium tabular-nums text-[#0A0A0A]">{formatINR(memberSavings)}</strong>
          <span className="text-[#6B6B6B]"> · {tier}</span>
        </p>
      </div>
    );
  }

  if (joinSavings <= 0) return null;
  return (
    <div className={shell}>
      <MemberBadge size={26} />
      <p className="min-w-0 text-sm font-normal text-[#6B6B6B]">
        Join KOVENIK Membership and save{' '}
        <strong className="font-medium tabular-nums text-[#0A0A0A]">{formatINR(joinSavings)}</strong> on this order.{' '}
        <Link href="/membership" className={`rounded-sm font-semibold underline underline-offset-2 transition-colors duration-150 hover:text-ds-signal ${focusRing}`}>
          View plans
        </Link>
      </p>
    </div>
  );
}

type LineProps = {
  item: CartItem;
  busy: boolean;
  /** Units on hand, when known (stock check or a rejected increase). */
  maxQuantity?: number;
  onQuantity: (item: CartItem, quantity: number) => void;
  onRemove: (item: CartItem) => void;
  /** Position in the list, for the staggered entrance. */
  index?: number;
};

function CartLine({ item, busy, maxQuantity, onQuantity, onRemove, index = 0 }: LineProps) {
  const outOfStock = maxQuantity !== undefined && maxQuantity <= 0;
  const atLimit = maxQuantity !== undefined && item.quantity >= maxQuantity;
  const lowStock = maxQuantity !== undefined && maxQuantity > 0 && maxQuantity <= LOW_STOCK;
  const href = item.slug ? productPath(item.slug) : undefined;
  // Sale + member saving on this line (MRP minus what the customer pays).
  const saving = item.mrp > item.price ? roundRupee((item.mrp - item.price) * item.quantity) : 0;

  const imageBox = (
    <div className="aspect-[4/5] w-[88px] overflow-hidden rounded-lg bg-[#E5E5E5] sm:w-[112px] lg:w-[128px]">
      {item.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async"
          src={cdnImage(item.image, 320)}
          alt={item.name}
          className={`h-full w-full object-cover object-top ${outOfStock ? 'opacity-50' : ''}`}
        />
      ) : null}
    </div>
  );

  const stepBtn =
    'flex h-11 w-11 items-center justify-center bg-white text-[#0A0A0A] transition-colors duration-150 hover:bg-[#E5E5E5] active:bg-[#E5E5E5] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white';

  // 44px tap area, 13px text, visible hover / pressed states.
  const textBtn = `min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium text-[#6B6B6B] transition-colors duration-150 hover:bg-[#E5E5E5] hover:text-[#0A0A0A] active:bg-[#E5E5E5] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent disabled:hover:text-[#6B6B6B] ${focusRing}`;

  const saveBtn = (extra: string) => (
    <button
      type="button"
      disabled
      title="Save for later is coming soon"
      aria-label={`Save ${item.name} for later (coming soon)`}
      className={`${textBtn} ${extra}`}
    >
      <Bookmark className="h-4 w-4" strokeWidth={1.75} />
      Save for later
    </button>
  );

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: Math.min(index, 6) * 0.06 }}
      aria-busy={busy || undefined}
      className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-4 gap-y-4 border-b border-[#E5E5E5] py-6 sm:grid-cols-[112px_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_170px_120px] lg:items-start lg:gap-x-6 lg:py-6"
    >
      {/* Product: image + details */}
      <div className="contents lg:flex lg:min-w-0 lg:gap-6">
        <div className="shrink-0">
          {href ? (
            <Link href={href} className={`block rounded-lg ${focusRing}`} aria-label={item.name}>
              {imageBox}
            </Link>
          ) : (
            imageBox
          )}
        </div>

        <div className="relative min-w-0 pr-11 lg:flex-1 lg:pr-0">
          {href ? (
            <Link
              href={href}
              className={`line-clamp-2 block rounded-sm text-[15px] font-semibold normal-case leading-snug text-[#0A0A0A] transition-colors duration-150 hover:underline sm:text-base ${focusRing}`}
            >
              {item.name}
            </Link>
          ) : (
            <span className="line-clamp-2 block text-[15px] font-semibold normal-case leading-snug text-[#0A0A0A] sm:text-base">
              {item.name}
            </span>
          )}

          <div className="mt-2 flex flex-wrap gap-2 text-[13px] text-[#0A0A0A]">
            <span className="rounded-lg border border-[#E5E5E5] bg-white px-2 py-1">Size: {tidySize(item.size)}</span>
            <span className="rounded-lg border border-[#E5E5E5] bg-white px-2 py-1">Colour: {tidyColour(item.color)}</span>
          </div>

          <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm tabular-nums">
            <span className="font-medium text-[#0A0A0A]">{formatINR(item.price)}</span>
            {item.mrp > item.price && (
              <span className="text-[13px] text-[#6B6B6B] line-through">{formatINR(item.mrp)}</span>
            )}
          </p>
          {saving > 0 && (
            <p className={`mt-1 text-[13px] font-medium tabular-nums ${GREEN}`}>You save {formatINR(saving)}</p>
          )}

          {outOfStock ? (
            <p role="alert" className={`mt-2 flex items-center gap-2 text-[13px] font-semibold ${RED}`}>
              <CircleAlert className="h-4 w-4 shrink-0" strokeWidth={2} />
              Out of stock. Remove it to continue.
            </p>
          ) : (
            lowStock && (
              <p className={`mt-2 text-[13px] font-medium ${maxQuantity <= 2 ? 'text-[#B45309]' : 'text-[#6B6B6B]'}`}>Only {maxQuantity} left</p>
            )
          )}

          <div className="mt-2 hidden items-center gap-2 lg:flex">
            {saveBtn('inline-flex -ml-3')}
            <button
              type="button"
              onClick={() => onRemove(item)}
              aria-label={`Remove ${item.name} from bag`}
              className={`${textBtn} inline-flex`}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
              Remove
            </button>
          </div>

          <button
            type="button"
            onClick={() => onRemove(item)}
            aria-label={`Remove ${item.name} from bag`}
            className={`absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-lg text-[#6B6B6B] transition-colors duration-200 hover:bg-[#E5E5E5] hover:text-[#0A0A0A] active:bg-[#E5E5E5] lg:hidden ${focusRing}`}
          >
            <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Quantity + total: own row on mobile, centre/right columns on desktop */}
      <div className="col-span-2 flex items-center justify-between gap-4 lg:contents">
        <div className="flex flex-col items-start gap-2 lg:items-center lg:justify-self-center">
          <div
            className="flex items-center overflow-hidden rounded-lg border border-[#E5E5E5] transition-colors duration-150 hover:border-[#0A0A0A]"
            role="group"
            aria-label={`Quantity for ${item.name}`}
          >
            <button
              type="button"
              onClick={() => onQuantity(item, item.quantity - 1)}
              disabled={busy || outOfStock || item.quantity <= 1}
              aria-label={`Decrease quantity of ${item.name}`}
              className={`${stepBtn} ${stepFocus}`}
            >
              <Minus className="h-4 w-4" />
            </button>
            <span
              className="flex h-11 w-10 items-center justify-center text-sm font-bold tabular-nums text-[#0A0A0A]"
              aria-live="polite"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#6B6B6B] motion-reduce:animate-none" aria-label="Updating" />
              ) : (
                item.quantity
              )}
            </span>
            <button
              type="button"
              onClick={() => onQuantity(item, item.quantity + 1)}
              disabled={busy || outOfStock || atLimit}
              aria-label={`Increase quantity of ${item.name}`}
              className={`${stepBtn} ${stepFocus}`}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {atLimit && !outOfStock && !lowStock && (
            <p role="status" className="text-[13px] font-semibold text-[#0A0A0A]">
              Maximum available: {maxQuantity}
            </p>
          )}
        </div>

        {saveBtn('inline-flex lg:hidden')}

        <div className={`text-right transition-opacity duration-200 lg:pt-2 ${busy ? 'opacity-50' : ''}`}>
          <p className="text-lg font-medium tabular-nums text-[#0A0A0A] lg:text-xl">
            {formatINR(item.price * item.quantity)}
          </p>
          {item.quantity > 1 && (
            <p className="text-[13px] tabular-nums text-[#6B6B6B]">
              {item.quantity} × {formatINR(item.price)}
            </p>
          )}
        </div>
      </div>
    </motion.li>
  );
}

function CouponPanel({
  coupon,
  minOrderShortfall,
  discount,
  signedIn,
}: {
  coupon: ReturnType<typeof useCartCoupon>;
  minOrderShortfall: number;
  discount: number;
  signedIn: boolean;
}) {
  const [input, setInput] = useState('');
  const { couponCode, applying, error, apply, remove, clearError } = coupon;
  const expired = /expired/i.test(error);

  const submit = async () => {
    if (await apply(input)) setInput('');
  };

  return (
    <div className="border-t border-[#E5E5E5] pt-6">
      <p className="text-sm font-semibold text-[#0A0A0A]">Promotion code</p>

      {coupon.blockedForMember ? (
        // Active members already get their member price; coupons do not stack on it.
        <p className="mt-2 text-[13px] text-[#6B6B6B]">{MEMBER_COUPON_MESSAGE}</p>
      ) : couponCode ? (
        // Applied: a removable chip replaces the input.
        <div className="mt-4">
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-full border border-[#E5E5E5] bg-white py-1 pl-4 pr-1"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Check className={`h-4 w-4 shrink-0 ${GREEN}`} strokeWidth={3} aria-hidden="true" />
              <span className="truncate text-sm font-bold uppercase tracking-[0.12em] text-[#0A0A0A]">
                {couponCode}
              </span>
              {discount > 0 && (
                <span className={`shrink-0 text-[13px] font-medium tabular-nums ${GREEN}`}>
                  Saved {formatINR(discount)}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={remove}
              aria-label={`Remove coupon ${couponCode}`}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#6B6B6B] transition-colors duration-200 hover:bg-[#E5E5E5] hover:text-[#0A0A0A] active:bg-[#E5E5E5] ${focusRing}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {minOrderShortfall > 0 && (
            <p role="alert" className="mt-2 text-[13px] text-[#0A0A0A]">
              Add {formatINR(minOrderShortfall)} more to use this coupon.
            </p>
          )}
        </div>
      ) : signedIn ? (
        <>
          <p className="mb-4 mt-1 text-[13px] text-[#6B6B6B]">
            Spaces and dashes are removed automatically.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (error) clearError();
              }}
              aria-label="Coupon code"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'coupon-message' : undefined}
              placeholder="ENTER CODE"
              autoCapitalize="characters"
              autoComplete="off"
              disabled={applying}
              className={`h-12 min-w-0 flex-1 rounded-lg border bg-white px-4 text-sm uppercase tracking-wider text-[#0A0A0A] transition-colors duration-150 placeholder:text-[#6B6B6B]/70 hover:border-[#0A0A0A] focus:border-[#0A0A0A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] disabled:opacity-60 ${
                error ? 'border-ds-signal' : 'border-[#E5E5E5]'
              }`}
            />
            <button
              type="submit"
              disabled={applying || !input.trim()}
              aria-busy={applying}
              className={`flex h-12 min-w-[88px] shrink-0 items-center justify-center rounded-lg border border-[#E5E5E5] bg-white px-4 text-[13px] font-bold uppercase tracking-[0.14em] text-[#0A0A0A] transition-colors duration-150 hover:border-[#0A0A0A] active:bg-[#E5E5E5] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-[#E5E5E5] ${focusRing}`}
            >
              {applying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  <span className="sr-only">Applying</span>
                </>
              ) : (
                'Apply'
              )}
            </button>
          </form>
          <p id="coupon-message" aria-live="polite" className="min-h-0">
            {applying && <span className="mt-2 block text-[13px] text-[#6B6B6B]">Checking your code…</span>}
            {error && !applying && (
              <span className={`mt-2 flex items-start gap-2 text-[13px] font-semibold leading-snug ${RED}`}>
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                {expired ? `${error} Try another code.` : error}
              </span>
            )}
          </p>
        </>
      ) : (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('ardenby-open-auth'))}
          className={`mt-4 flex min-h-[48px] w-full items-center justify-center rounded-lg border border-[#E5E5E5] bg-white px-4 text-[13px] font-bold uppercase tracking-[0.16em] text-[#6B6B6B] transition-colors duration-150 hover:border-[#0A0A0A] hover:text-[#0A0A0A] active:bg-[#E5E5E5] ${focusRing}`}
        >
          Sign in to use a coupon
        </button>
      )}
    </div>
  );
}

function Recommendations({ exclude }: { exclude: Set<string> }) {
  const { products, loading } = useHomeProducts();

  const picks = useMemo(
    () =>
      products
        .filter((p) => !exclude.has(p.id) && p.images?.[0] && p.price > 0)
        .slice(0, 4),
    [products, exclude]
  );

  if (loading || picks.length === 0) return null;

  return (
    <section aria-labelledby="also-like" className="mt-12 lg:mt-16">
      <div className="flex items-end justify-between gap-4">
        <div>
          <Eyebrow>Complete the look</Eyebrow>
          <h2
            id="also-like"
            className="mt-2 text-[22px] font-semibold normal-case leading-tight text-[#0A0A0A] sm:text-2xl"
          >
            You may also like
          </h2>
        </div>
        <Link
          href="/shop"
          className={`shrink-0 pb-1 text-[13px] font-semibold text-[#0A0A0A] underline underline-offset-4 hover:text-[#6B6B6B] ${focusRing}`}
        >
          View all
        </Link>
      </div>

      {/* Swipe row on phones/tablets, 4-up grid on desktop */}
      <ul className="-mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:gap-6 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 lg:pb-0">
        {picks.map((p) => {
          const off =
            p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
          return (
            <li
              key={p.id}
              className="w-[44vw] max-w-[220px] shrink-0 snap-start lg:w-auto lg:max-w-none"
            >
              <Link href={`/product/${p.slug}`} className={`group block ${focusRing}`}>
                <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-[#E5E5E5]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cdnImage(p.images[0], 480)}
                    alt={p.name}
                    loading="lazy"
                    className="h-full w-full origin-top object-cover object-top transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                  {off > 0 && (
                    <span className="absolute left-2 top-2 bg-[#0A0A0A] px-2 py-1 text-xs font-semibold uppercase tracking-wider text-white">
                      {off}% OFF
                    </span>
                  )}
                </div>
                <div className="pt-4">
                  <p className="line-clamp-2 text-sm font-medium leading-snug text-[#0A0A0A]">{p.name}</p>
                  <p className="mt-1 flex items-center gap-2 text-sm tabular-nums">
                    <span className="font-medium text-[#0A0A0A]">{formatINR(p.price)}</span>
                    {p.mrp > p.price && (
                      <span className="text-[13px] text-[#6B6B6B] line-through">
                        {formatINR(p.mrp)}
                      </span>
                    )}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SummaryRow({
  label,
  children,
  strong,
  saving,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  strong?: boolean;
  saving?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4">
      <dt className={strong ? 'font-semibold text-[#0A0A0A]' : 'font-normal text-[#6B6B6B]'}>{label}</dt>
      <dd
        className={`tabular-nums ${
          saving ? `font-medium ${GREEN}` : strong ? 'font-semibold text-[#0A0A0A]' : 'font-normal text-[#0A0A0A]'
        }`}
      >
        {children}
      </dd>
    </div>
  );
}

export default function CartPage() {
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const addItem = useCartStore((s) => s.addItem);

  // The persisted cart only exists on the client; render a neutral shell first
  // so server and first client render match.
  const [mounted, setMounted] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [busyLines, setBusyLines] = useState<Set<string>>(new Set());
  // Max quantity per line, learned from the server's stock validation.
  const [stockLimits, setStockLimits] = useState<Record<string, number>>({});
  const pending = useRef<Set<string>>(new Set());
  // Same server-computed window as checkout and the order confirmation.
  const { label: eta } = useDeliveryWindow();

  useEffect(() => {
    setMounted(true);
    const syncAuth = () => setSignedIn(Boolean(localStorage.getItem('ardenby_token')));
    syncAuth();
    window.addEventListener('storage', syncAuth);
    window.addEventListener('focus', syncAuth);
    return () => {
      window.removeEventListener('storage', syncAuth);
      window.removeEventListener('focus', syncAuth);
    };
  }, []);

  const baseItems = useMemo(() => (mounted ? items : []), [mounted, items]);
  // Member prices (display; the server recomputes them at checkout).
  const memberCart = useMemberCartItems(baseItems);
  const safeItems = memberCart.items;
  const itemCount = safeItems.reduce((n, i) => n + i.quantity, 0);
  const available = useStockAvailability(safeItems);
  // Units we know are available for a line: the stock check, tightened by any rejected increase.
  const maxFor = (item: CartItem): number | undefined => {
    const checked = available[item.variantId];
    const learned = stockLimits[stockKey(item)];
    if (checked === undefined) return learned;
    return learned === undefined ? checked : Math.min(checked, learned);
  };
  const hasOutOfStock = safeItems.some((i) => (maxFor(i) ?? 1) <= 0);
  const rawSubtotal = calculateCartPricing(safeItems).subtotal;

  const coupon = useCartCoupon(rawSubtotal, Boolean(memberCart.member));
  const pricing = calculateCartPricing(safeItems, coupon.pricingCoupon, { freeShipping: memberCart.freeShipping });
  const { subtotal, productSavings, discount, shipping, gst, total, totalSavings, taxIncluded } = pricing;
  const bagTotalMrp = subtotal + productSavings;
  // productSavings (MRP - payable) already contains the member saving; show them separately.
  const memberSavings = Math.min(Math.round(memberCart.memberSavings * 100) / 100, productSavings);
  const saleSavings = Math.round((productSavings - memberSavings) * 100) / 100;
  const itemsLabel = itemCount === 1 ? 'item' : 'items';

  const minOrderShortfall =
    coupon.couponCode && coupon.rule && subtotal < coupon.rule.minOrder
      ? coupon.rule.minOrder - subtotal
      : 0;

  const handleQuantity = async (item: CartItem, quantity: number) => {
    const key = lineKey(item);
    const max = maxFor(item);
    if (pending.current.has(key) || quantity < 1) return;
    if (max !== undefined && quantity > max) return;

    pending.current.add(key);
    setBusyLines(new Set(pending.current));

    try {
      await updateQuantity(item.productId, item.size, item.color, quantity);
      setStockLimits((prev) => {
        const k = stockKey(item);
        if (prev[k] === undefined || quantity <= prev[k]) return prev;
        const { [k]: _dropped, ...rest } = prev;
        return rest;
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to update quantity.';
      if (/stock|inventory|insufficient/i.test(message)) {
        // The quantity before a rejected increase is the maximum available.
        if (quantity > item.quantity) {
          setStockLimits((prev) => ({ ...prev, [stockKey(item)]: item.quantity }));
        }
      } else {
        toast.error(message, { position: 'top-right' });
      }
    } finally {
      pending.current.delete(key);
      setBusyLines(new Set(pending.current));
    }
  };

  const handleRemove = (item: CartItem) => {
    removeItem(item.productId, item.size, item.color);
    toast(`${item.name} removed from your bag`, {
      position: 'top-right',
      duration: UNDO_MS,
      action: {
        label: 'Undo',
        onClick: () => {
          const { quantity, ...rest } = item;
          void addItem(rest, quantity);
        },
      },
    });
  };

  const handleCheckout = (e: MouseEvent<HTMLAnchorElement>) => {
    if (hasOutOfStock) {
      e.preventDefault();
      toast.error('Remove out-of-stock items to continue.', { position: 'top-right' });
      return;
    }
    if (localStorage.getItem('ardenby_token')) return;
    e.preventDefault();
    toast.message('Please sign in to your account before checkout.', {
      position: 'top-right',
    });
    window.dispatchEvent(new Event('ardenby-open-auth'));
  };

  const inBag = useMemo(
    () => new Set(safeItems.map((i) => i.productId)),
    [safeItems]
  );

  const checkoutClass = `group flex min-h-[48px] w-full items-center justify-center gap-4 rounded-lg bg-ds-signal text-sm font-bold uppercase tracking-[0.18em] text-white kv-fill active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 ${hasOutOfStock ? 'opacity-50' : ''} ${focusRing}`;

  return (
    <div className="min-h-screen bg-white py-8 text-[#6B6B6B] lg:py-12">
      <div
        className={`mx-auto max-w-[1280px] px-4 sm:px-8 lg:px-12 ${
          safeItems.length > 0 ? 'pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-0' : ''
        }`}
      >
        {!mounted ? (
          <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true">
            <Loader2 className="h-6 w-6 animate-spin text-[#6B6B6B]" />
          </div>
        ) : safeItems.length === 0 ? (
          <>
            <h1 className="mb-8 border-b border-[#E5E5E5] pb-6 text-[28px] font-semibold normal-case tracking-tight text-[#0A0A0A] sm:text-[32px]">
              Your shopping bag
            </h1>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={`flex flex-col items-center px-6 py-24 text-center sm:py-24 ${CARD}`}
            >
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-[#E5E5E5] bg-white">
                <ShoppingBag className="h-7 w-7 text-[#6B6B6B]" strokeWidth={1.5} />
              </div>
              <h2 className="mb-2 text-[22px] font-semibold normal-case text-[#0A0A0A] sm:text-2xl">
                Your shopping bag is empty
              </h2>
              <p className="mb-8 max-w-sm text-sm text-[#6B6B6B]">
                Your next statement piece is waiting.
              </p>
              <Link
                href="/shop"
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#0A0A0A] px-8 text-[13px] font-bold uppercase tracking-[0.18em] text-white transition-colors duration-200 hover:bg-ds-signal active:bg-[#0A0A0A] ${focusRing}`}
              >
                Continue shopping
                <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
          </>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(340px,1fr)] lg:gap-12">
            <div className="min-w-0">
              <div className="mb-6 flex items-end justify-between gap-x-4 gap-y-2">
                <h1 className="text-[28px] font-semibold normal-case leading-tight tracking-tight text-[#0A0A0A] sm:text-[32px]">
                  Your shopping bag{' '}
                  <span className="whitespace-nowrap text-sm font-normal text-[#6B6B6B]">
                    ({itemCount} {itemsLabel})
                  </span>
                </h1>
                <Link
                  href="/shop"
                  className={`hidden min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-2 text-[13px] font-semibold text-[#0A0A0A] transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5] sm:inline-flex ${focusRing}`}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Continue shopping
                </Link>
              </div>

              <div className="mb-6 space-y-4">
                <ShippingNote free={memberCart.freeShipping} />
                <MemberSavingsBanner
                  tier={memberCart.member?.planName ?? null}
                  memberSavings={memberCart.memberSavings}
                  joinSavings={memberCart.joinSavings}
                />
              </div>

              <div
                aria-hidden="true"
                className="hidden grid-cols-[minmax(0,1fr)_170px_120px] gap-x-6 border-b border-[#E5E5E5] pb-4 text-xs font-medium uppercase tracking-[0.12em] text-[#6B6B6B] lg:grid"
              >
                <span>Product</span>
                <span className="text-center">Quantity</span>
                <span className="text-right">Total</span>
              </div>

              <ul aria-label="Cart items" className="border-t border-[#E5E5E5] lg:border-t-0">
                <AnimatePresence>
                  {safeItems.map((item, i) => (
                    <CartLine
                      key={lineKey(item)}
                      index={i}
                      item={item}
                      busy={busyLines.has(lineKey(item))}
                      maxQuantity={maxFor(item)}
                      onQuantity={(it, q) => void handleQuantity(it, q)}
                      onRemove={handleRemove}
                    />
                  ))}
                </AnimatePresence>
              </ul>

              <Link
                href="/shop"
                className={`mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-[13px] font-semibold text-[#0A0A0A] transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5] sm:hidden ${focusRing}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Continue shopping
              </Link>

              <Recommendations exclude={inBag} />

              <ul className="mt-12 grid grid-cols-3 divide-x divide-[#E5E5E5] border-y border-[#E5E5E5]">
                {[
                  { Icon: ShieldCheck, label: 'Secure checkout' },
                  {
                    Icon: Truck,
                    label: memberCart.freeShipping ? 'Free member shipping' : `Flat ${formatINR(SHIPPING_FEE)} shipping`,
                  },
                  { Icon: RotateCcw, label: '7-day returns' },
                ].map(({ Icon, label }) => (
                  <li
                    key={label}
                    className="flex flex-col items-center justify-center gap-2 px-2 py-6 text-center sm:flex-row sm:gap-4"
                  >
                    <Icon className="h-5 w-5 shrink-0 text-[#0A0A0A]" strokeWidth={1.5} />
                    <span className="text-[13px] font-bold uppercase leading-snug tracking-[0.16em] text-[#0A0A0A] sm:text-[13px]">
                      {label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <aside
              aria-label="Order summary"
              // 68px sticky header + 24px breathing room; scrolls inside itself on short screens.
              className={`${CARD} transition-opacity duration-200 lg:sticky lg:top-[92px] ${
                busyLines.size > 0 ? 'opacity-70' : ''
              }`}
            >
              {/* Phones: collapsible header that always shows the total */}
              <button
                type="button"
                onClick={() => setSummaryOpen((o) => !o)}
                aria-expanded={summaryOpen}
                aria-controls="order-summary-body"
                className={`flex w-full items-center justify-between gap-4 rounded-2xl p-4 text-left sm:p-6 lg:hidden ${focusRing}`}
              >
                <span className="text-lg font-semibold normal-case text-[#0A0A0A]">
                  Order summary
                </span>
                <span className="flex items-center gap-2">
                  <AnimatedAmount value={total} className="text-lg font-medium tabular-nums text-[#0A0A0A]" />
                  <ChevronDown
                    className={`h-5 w-5 text-[#0A0A0A] transition-transform duration-200 motion-reduce:transition-none ${
                      summaryOpen ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              <div
                id="order-summary-body"
                className={`${summaryOpen ? 'block' : 'hidden'} px-4 pb-6 sm:px-6 lg:block lg:p-6`}
              >
                <div className="mb-6 hidden items-baseline justify-between lg:flex">
                  <h2 className="text-2xl font-semibold normal-case text-[#0A0A0A]">
                    Order summary
                  </h2>
                  <span className="text-[13px] text-[#6B6B6B]">
                    {itemCount} {itemsLabel}
                  </span>
                </div>

                {/* Bag total - discounts = Subtotal; - coupon + shipping + GST = Total payable */}
                <dl className="space-y-4 text-sm">
                  <SummaryRow label="Bag total (MRP)">{formatINR(bagTotalMrp)}</SummaryRow>
                  {saleSavings > 0 && (
                    <SummaryRow label="Discount on MRP" saving>
                      −{formatINR(saleSavings)}
                    </SummaryRow>
                  )}
                  {memberSavings > 0 && (
                    <SummaryRow label="Member Savings" saving>
                      −{formatINR(memberSavings)}
                    </SummaryRow>
                  )}
                  <div className="border-t border-[#E5E5E5] pt-4">
                    <SummaryRow label="Subtotal" strong>
                      {formatINR(subtotal)}
                    </SummaryRow>
                  </div>
                  {discount > 0 && (
                    <SummaryRow
                      label={`Coupon${coupon.couponCode ? ` (${coupon.couponCode})` : ''}`}
                      saving
                    >
                      −{formatINR(discount)}
                    </SummaryRow>
                  )}
                  <div>
                    <SummaryRow label="Shipping">
                      {shipping === 0 ? 'FREE' : formatINR(shipping)}
                    </SummaryRow>
                    {eta && (
                      <p className="mt-1 text-[13px] text-[#6B6B6B]">Estimated delivery: {eta}</p>
                    )}
                  </div>
                  <SummaryRow label={taxIncluded ? 'GST (included in prices)' : 'GST'}>
                    {formatINR(gst)}
                  </SummaryRow>
                </dl>

                <div className="mt-6">
                  <CouponPanel
                    coupon={coupon}
                    minOrderShortfall={minOrderShortfall}
                    discount={discount}
                    signedIn={signedIn}
                  />
                </div>

                <div className="mt-6 border-t border-[#0A0A0A] pt-6">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <span className="text-base font-bold text-[#0A0A0A]">Total payable</span>
                      <p className="mt-1 text-[13px] text-[#6B6B6B]">
                        {taxIncluded ? 'Inclusive of all taxes' : 'GST and shipping added above'}
                      </p>
                    </div>
                    <strong className="text-3xl font-medium tabular-nums tracking-tight text-[#0A0A0A] sm:text-4xl">
                      <AnimatedAmount value={total} />
                    </strong>
                  </div>
                  {totalSavings > 0 && (
                    <p className={`mt-4 flex items-center gap-2 text-sm font-medium ${GREEN}`}>
                      <Tag className="h-4 w-4" strokeWidth={1.75} />
                      You&apos;re saving {formatINR(totalSavings)} on this order
                    </p>
                  )}
                </div>

                <div className="mt-6 hidden space-y-4 lg:block">
                  <Link
                    href="/checkout"
                    onClick={handleCheckout}
                    aria-disabled={hasOutOfStock || undefined}
                    className={checkoutClass}
                    data-sweep="black"
                  >
                    Proceed to checkout
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </Link>
                  <p className="text-center text-[13px] text-[#6B6B6B]">
                    {hasOutOfStock ? 'Remove out-of-stock items to continue' : 'Secure checkout · 7-day returns'}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>

      {mounted && safeItems.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E5E5] bg-white lg:hidden">
          <div className="mx-auto flex max-w-[640px] items-center justify-between gap-4 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-4">
            <div className="min-w-0">
              <p className="text-[13px] text-[#6B6B6B]">
                Total · {itemCount} {itemsLabel}
              </p>
              <p className="truncate text-xl font-medium tabular-nums text-[#0A0A0A]">
                {formatINR(total)}
              </p>
              {hasOutOfStock && (
                <p className={`text-[13px] font-semibold ${RED}`}>Remove out-of-stock items</p>
              )}
            </div>
            <Link
              href="/checkout"
              onClick={handleCheckout}
              aria-disabled={hasOutOfStock || undefined}
              className={`flex min-h-[48px] shrink-0 items-center rounded-lg bg-[#0A0A0A] px-6 text-[13px] font-bold uppercase tracking-[0.14em] text-white transition-all duration-200 hover:bg-ds-signal active:scale-[0.98] active:bg-[#0A0A0A] motion-reduce:transition-none motion-reduce:active:scale-100 ${hasOutOfStock ? 'opacity-50' : ''} ${focusRing}`}
            >
              Proceed to checkout
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
