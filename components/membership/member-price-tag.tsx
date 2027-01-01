'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

import { MemberBadge, MEMBER_RED } from '@/components/membership/member-badge';
import { useMemberPricing } from '@/hooks/use-member-pricing';
import { formatINR } from '@/lib/format';

/** Card-sized money: whole rupees only (no paise), so the small card never overflows. */
const rupees = (n: number) => formatINR(Math.round(n));
import { cn } from '@/lib/utils';

/**
 * What membership means for ONE product, for whoever is looking:
 *   active member  -> their member price and saving
 *   everyone else  -> the KOVENIK MEMBER price as an invitation to join (never applied to them)
 * Returns null when the product has no membership price (not eligible / no reduction).
 * `price` is the product's current selling price (sale price already applied).
 */
export function useProductMemberPrice(productId: string, price: number) {
  const { member, prices, preview } = useMemberPricing();
  const own = prices[productId];

  if (member) {
    if (own === undefined || own >= price) return null;
    return { isMember: true as const, memberPrice: own, saving: price - own };
  }
  const offered = preview?.prices[productId];
  if (offered === undefined || offered >= price) return null;
  return { isMember: false as const, memberPrice: offered, saving: price - offered };
}

/**
 * Product-card member block, neutral (no red): shield, "Member price" label + price on one line,
 * then the saving (members) or a join link (everyone else). Lines never wrap; long text truncates.
 */
export function MemberPriceTag({
  productId,
  price,
  className,
  pill = false,
}: {
  productId: string;
  price: number;
  className?: string;
  /** One soft-gradient pill: "Member price ₹849 · Save ₹150 · Join" (wraps on narrow cards). The whole pill links
   *  to /membership and has a 44px tap area without looking bigger. */
  pill?: boolean;
}) {
  const info = useProductMemberPrice(productId, price);
  if (!info) return null;

  if (pill) {
    return (
      <Link
        href="/membership"
        aria-label={`${info.isMember ? 'Your member price' : 'Member price'} ${rupees(info.memberPrice)}, ${info.isMember ? 'you save' : 'save'} ${rupees(info.saving)}${info.isMember ? '' : ', join membership'}`}
        // The ::before stretches the tap area to 44px tall without changing how big the pill looks.
        className={cn(
          "group/pill relative mt-2 inline-flex max-w-full flex-wrap items-center gap-x-2 self-start rounded-md border border-[rgba(213,0,28,0.18)] bg-[linear-gradient(90deg,rgba(213,0,28,0.12),rgba(255,184,77,0.22))] px-2 py-1 text-[13px] leading-5 text-[#0A0A0A] transition-colors duration-200 before:absolute before:inset-x-0 before:-inset-y-2 before:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0A0A0A]",
          className
        )}
      >
        <span>Member price</span>
        <strong className="whitespace-nowrap font-medium tabular-nums">{rupees(info.memberPrice)}</strong>
        {/* "Save ₹X" and "Join" always travel together: on a very narrow card they drop to the second line as a pair. */}
        <span className="inline-flex gap-x-2 whitespace-nowrap">
          <span className="font-medium text-ds-signal/70">{info.isMember ? 'You save' : 'Save'} {rupees(info.saving)}</span>
          {!info.isMember && (
            <ChevronRight
              aria-hidden="true"
              className="h-4 w-4 self-center transition-transform duration-200 group-hover/pill:translate-x-0.5 motion-reduce:transition-none"
            />
          )}
        </span>
      </Link>
    );
  }

  return (
    <div className={cn('mt-2 flex min-w-0 items-center gap-2 rounded-md border border-[rgba(213,0,28,0.18)] bg-[linear-gradient(90deg,rgba(213,0,28,0.12),rgba(255,184,77,0.22))] px-2 py-2', className)}>
      <MemberBadge size={18} label={false} tone="ink" className="shrink-0" />
      <div className="min-w-0 flex-1 text-[#0A0A0A]">
        <p className="flex flex-col leading-tight md:flex-row md:items-baseline md:gap-2 md:whitespace-nowrap">
          <span className="text-[13px] font-medium text-[#6B6B6B] md:text-[13px]">Member price</span>
          <strong className="text-[14px] font-medium tabular-nums">{rupees(info.memberPrice)}</strong>
        </p>
        {info.isMember ? (
          <p className="mt-1 truncate text-[13px] font-medium leading-tight text-ds-signal/70 md:text-[13px]">
            You save {rupees(info.saving)}
          </p>
        ) : (
          <Link
            href="/membership"
            className="mt-1 block truncate text-[13px] font-medium leading-tight text-ds-signal/70 underline underline-offset-2 hover:text-[#0A0A0A] md:text-[13px]"
          >
            Save {rupees(info.saving)} · Join
          </Link>
        )}
      </div>
    </div>
  );
}

/** Product page block: member price and saving, or a "join and save" prompt. */
export function MemberPriceNote({
  productId,
  price,
  className,
}: {
  productId: string;
  price: number;
  className?: string;
}) {
  const info = useProductMemberPrice(productId, price);
  if (!info) return null;

  return (
    <Link
      href="/membership"
      aria-label={`KOVENIK member price ${rupees(info.memberPrice)}. ${
        info.isMember ? 'View your membership' : 'View membership'
      }`}
      className={cn(
        'group flex w-full items-center gap-4 rounded-md border border-[#E5E5E5] bg-[#E5E5E5] px-4 py-4 text-[#0A0A0A] transition-colors hover:bg-[#F6ECD6]',
        className
      )}
    >
      <MemberBadge size={26} />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-tight">
          KOVENIK member price{' '}
          <strong className="text-[17px] font-medium tabular-nums">{rupees(info.memberPrice)}</strong>
        </p>
        <p className="mt-1 text-[13px] font-semibold leading-tight" style={{ color: MEMBER_RED }}>
          {info.isMember ? `Member savings ${rupees(info.saving)}` : `Join KOVENIK Membership and save ${rupees(info.saving)}`}
        </p>
      </div>
      <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/**
 * Product-page coupon line. `couponPrice` is the merchandising "price with a coupon" stored on the
 * product; it is worked out against the regular selling price, so it must never be shown next to a
 * member's own price as if it were their price. Members are told coupons apply on top instead
 * (the cart shows the exact total).
 */
export function CouponOfferLine({ couponPrice, className }: { couponPrice: number; className?: string }) {
  const { member } = useMemberPricing();
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-dashed border-[var(--line)] py-4 text-[14px] text-[var(--charcoal)]',
        className
      )}
    >
      <span className="border border-[var(--gold)] px-2 py-1 text-[13px] font-semibold uppercase leading-none tracking-[0.14em] text-[var(--gold)]">
        Coupon
      </span>
      {member ? (
        <span>Have a coupon? It applies on top of your member price at checkout.</span>
      ) : (
        <>
          <span>
            Price with a coupon: <span className="font-medium text-[var(--ink)]">{formatINR(couponPrice)}</span>
          </span>
          <span className="text-[13px] text-[var(--muted)] sm:ml-auto">Apply code at checkout</span>
        </>
      )}
    </div>
  );
}

/** Cart / checkout row under a line: member price and the saving on that line. */
export function MemberLineSaving({ saving, className }: { saving: number; className?: string }) {
  if (saving <= 0) return null;
  return (
    <p className={cn('flex items-center gap-2 text-[13px] font-semibold', className)} style={{ color: MEMBER_RED }}>
      <MemberBadge size={14} label={false} />
      Member savings {formatINR(saving)}
    </p>
  );
}

/**
 * Product-page price block.
 * With a member price: a highlighted pill leads (as the headline price), the regular price follows
 * (struck through only for active members, who do not pay it). Without one: a plain price row.
 */
export function PdpPriceBlock({
  productId,
  price,
  mrp,
  discount,
}: {
  productId: string;
  price: number;
  mrp?: number;
  discount: number;
}) {
  const info = useProductMemberPrice(productId, price);

  if (!info) {
    return (
      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-[26px] font-medium leading-none tracking-tight text-[#0A0A0A] lg:text-[28px]">{formatINR(price)}</span>
          {mrp !== undefined && mrp > price && (
            <span className="text-[16px] text-[#6B6B6B] line-through">
              <span className="sr-only">Regular price </span>
              {formatINR(mrp)}
            </span>
          )}
          {discount > 0 && (
            <span className="rounded-full bg-ds-signal px-[12px] py-[6px] text-[13px] font-semibold leading-none text-white">{discount}% OFF</span>
          )}
        </div>
        <p className="mt-2 text-[13px] text-[#6B6B6B]">+ 5% GST at checkout</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link
          href="/membership"
          aria-label={`${info.isMember ? 'Your member price' : 'Member price'} ${rupees(info.memberPrice)}. ${info.isMember ? 'View your membership' : 'View membership'}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-[#0A0A0A] px-4 py-2 text-[16px] text-white transition-colors duration-200 hover:bg-ds-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
        >
          <span>{info.isMember ? 'Your member price' : 'KOVENIK Member'}</span>
          <strong className="text-[20px] font-medium tabular-nums">{rupees(info.memberPrice)}</strong>
        </Link>
        <span className={`text-[16px] text-[#6B6B6B] ${info.isMember ? 'line-through' : ''}`}>
          <span className="sr-only">Regular price </span>
          {formatINR(price)}
        </span>
      </div>
      <p className="mt-2 text-[13px] text-[#6B6B6B]">
        {info.isMember ? `You save ${rupees(info.saving)}. ` : `Join KOVENIK Membership and save ${rupees(info.saving)}. `}
        + 5% GST at checkout
      </p>
    </div>
  );
}

/**
 * Card price line. With a membership price: the member price is the main bold price, the normal price sits beside it
 * struck through at low opacity. Without one: the regular price (+ MRP and % off when on sale).
 */
export function CardPrice({
  productId,
  price,
  mrp,
  discount,
  className,
  priceClassName,
  pill,
}: {
  productId: string;
  price: number;
  pill?: boolean;
  mrp?: number;
  discount?: number;
  className?: string;
  priceClassName?: string;
}) {
  const info = useProductMemberPrice(productId, price);
  const priceCls = cn('whitespace-nowrap font-medium leading-6 text-kv-ink', priceClassName ?? 'text-[16px] md:text-[17px]');

  const onSale = !!mrp && mrp > price;
  const regularRow = (
    <div className={cn('flex flex-wrap items-baseline gap-x-2', className)}>
      <span className={priceCls}>{formatINR(price)}</span>
      {onSale && (
        <>
          <span className="whitespace-nowrap text-[13px] leading-6 text-kv-sub line-through">{formatINR(mrp)}</span>
          {!!discount && <span className="whitespace-nowrap text-[13px] font-bold uppercase leading-6 text-kv-gold-text">{discount}% off</span>}
        </>
      )}
    </div>
  );

  // With a member price: the member price pill leads and the normal price is struck through beside it (all screen sizes).
  if (info) {
    return (
      <div className={cn('flex flex-nowrap items-center gap-x-2', className)}>
        <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-[4px] border border-[rgba(213,0,28,0.18)] bg-[linear-gradient(90deg,rgba(213,0,28,0.12),rgba(255,184,77,0.22))] px-1.5 py-[3px] text-[11px] font-medium leading-4 text-kv-ink md:px-2 md:text-[13px]">
          Member Price <strong className="font-medium tabular-nums">{rupees(info.memberPrice)}</strong>
        </span>
        <span className="whitespace-nowrap text-[11px] leading-4 text-kv-ink line-through opacity-60 md:text-[13px]">{rupees(price)}</span>
      </div>
    );
  }
  return regularRow;
}
