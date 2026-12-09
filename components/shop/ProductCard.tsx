'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, Plus } from 'lucide-react';

import { cn } from '@/lib/utils';
import { formatINR } from '@/lib/format';
import { useWishlistStore } from '@/store/wishlist-store';
import { useCartStore } from '@/store/cart-store';
import { WishlistLoginModal } from '@/components/product/product-card';
import { RatingLink } from '@/components/product/rating-link';
import { useProductMemberPrice } from '@/components/membership/member-price-tag';
import type { ToastPush } from '@/app/shop/shop-ui';
import {
  focusQty,
  normalizeProductColors,
  saveNotify,
  sizeQty,
  stateOfQty,
  totalStock,
  type ProductColorDot,
} from '@/app/shop/shop-stock';

import { swatchBackground } from './ColourSwatches';
import { discountPct } from './shop-filters';

export type ColorStatus = 'ok' | 'loading' | 'error';

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];

function ColourDots({
  colors,
  status,
  onRetry,
}: {
  colors: ProductColorDot[];
  status: ColorStatus;
  onRetry: () => void;
}) {
  if (status === 'loading') {
    return (
      <span className="flex items-center gap-2" role="status" aria-label="Loading colours">
        {[0, 1, 2].map((i) => (
          <span key={i} className="kvl-skeleton h-[11px] w-[11px] rounded-full" />
        ))}
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span role="alert" className="text-[13px] text-[var(--muted)]">
        Colours couldn&apos;t load ·{' '}
        <button type="button" onClick={onRetry} className="font-semibold uppercase tracking-[0.1em] text-[var(--ink)] underline">
          Retry
        </button>
      </span>
    );
  }
  if (colors.length === 0) return <span className="h-[11px]" aria-hidden />;
  const shown = colors.slice(0, 4);
  const extra = colors.length - shown.length;
  return (
    <span className="flex items-center gap-2" aria-label={`Colours: ${colors.map((c) => c.name).join(', ')}`}>
      {shown.map((c) => (
        <span
          key={c.name}
          title={c.name}
          aria-hidden
          className="h-[11px] w-[11px] rounded-full border border-black/20"
          style={{ background: swatchBackground(c.hex, c.hex2) }}
        />
      ))}
      {extra > 0 && <span className="text-[13px] font-medium text-[var(--muted)]">+{extra}</span>}
    </span>
  );
}

export function ProductCard({
  product,
  focusSizes,
  colorStatus,
  onRetryColors,
  onRefresh,
  onToast,
  priority = false,
}: {
  product: any;
  /** sizes currently selected in the filters */
  focusSizes: string[];
  colorStatus: ColorStatus;
  onRetryColors: (product: any) => void;
  /** fetch fresh variants from the server; resolves null if unavailable */
  onRefresh: (product: any) => Promise<any | null>;
  onToast: ToastPush;
  priority?: boolean;
}) {
  const wishlist = useWishlistStore();
  const addItem = useCartStore((s) => s.addItem);
  const router = useRouter();
  const isWishlisted = wishlist.has(product.id);
  const [loginOpen, setLoginOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const price: number = product.price;
  const memberInfo = useProductMemberPrice(product.id, price);
  const mrp: number | undefined = product.mrp && product.mrp > price ? product.mrp : undefined;
  const pct = discountPct(product);
  const href = `/product/${product.slug}`;
  const images: string[] = product.images || [];

  const carried = ((product.sizes as string[]) || []).map((x) => String(x).toUpperCase());
  const sizes: string[] = carried.length ? ALL_SIZES.filter((s) => carried.includes(s)) : ALL_SIZES.slice(1, 6);
  const total = totalStock(product);
  const fullySoldOut = total <= 0;
  const soldOutInFocus = !fullySoldOut && focusSizes.length > 0 && focusQty(product, focusSizes) <= 0;
  const unavailable = fullySoldOut || soldOutInFocus;

  // No size is pre-selected (unless one is filtered): "Add to cart" stays disabled until the shopper picks one.
  const [size, setSize] = useState<string>(focusSizes[0] && sizes.includes(focusSizes[0]) ? focusSizes[0] : '');
  const focusKey = focusSizes.join(',');
  useEffect(() => {
    if (focusSizes[0] && sizes.includes(focusSizes[0])) setSize(focusSizes[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  const colors = normalizeProductColors(product);
  const tag = product.limitedEdition ? 'LIMITED DROP' : product.bestSeller ? 'BESTSELLER' : product.newArrival ? 'NEW' : null;

  const notify = (forSize?: string) => {
    saveNotify(product.id, forSize);
    onToast({
      variant: 'wish',
      title: 'Noted',
      message: `We'll flag ${product.name}${forSize ? ` in ${forSize}` : ''} for you.`,
    });
  };

  const soldOutToast = (p: any, s: string) => {
    const next = ALL_SIZES.find((x) => x !== s && sizeQty(p, x) > 0);
    onToast(
      {
        variant: 'stock',
        title: 'Out of stock',
        message: `${p.name} in size ${s} just sold out.`,
        thumb: p.images?.[0],
        actions: [
          { label: 'Notify me', primary: true, onClick: () => notify(s) },
          ...(next ? [{ label: `Try size ${next}`, onClick: () => setSize(next) }] : []),
        ],
      },
      { replace: true }
    );
  };

  const pickSize = (s: string) => {
    setSize(s);
    const q = sizeQty(product, s);
    if (stateOfQty(q) === 'low') {
      onToast(
        { variant: 'low', title: 'Low stock', message: `${product.name} — only ${q} left in ${s}.` },
        { replace: true }
      );
    }
  };

  const handleWishlist = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('ardenby_token') : null;
    if (!token) {
      setLoginOpen(true);
      return;
    }
    wishlist.toggle({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images?.[0],
      price: product.price,
      mrp: product.mrp,
    });
    if (!isWishlisted) {
      onToast({ variant: 'wish', title: 'Saved', message: `${product.name} saved to your wishlist.` });
    }
  };

  /** Re-checks stock with the server first; never adds a sold-out size. */
  const handleAdd = async () => {
    if (adding || !size) return;
    setAdding(true);
    let navigating = false;
    try {
      const fresh = (await onRefresh(product)) ?? product;
      if (sizeQty(fresh, size) <= 0) {
        soldOutToast(fresh, size);
        return;
      }
      const rawVariants: any[] = Array.isArray(fresh.variants) ? fresh.variants : [];
      const v = rawVariants.find(
        (x) =>
          String(x.size ?? '').trim().toUpperCase() === size &&
          Number(x.inventory ?? x.stock ?? 0) > 0 &&
          x.id
      );
      if (!v && rawVariants.length > 0) {
        soldOutToast(fresh, size);
        return;
      }
      const added = await addItem({
        productId: fresh.id,
        variantId: v?.id,
        slug: fresh.slug,
        name: fresh.name,
        image: fresh.images?.[0],
        size: v?.size ?? size,
        color: v?.color,
        price: fresh.price,
        mrp: fresh.mrp,
      });
      if (!added) return;
      // Keep `adding` set while navigating so the button can't fire twice.
      navigating = true;
      setPanelOpen(false);
      router.push('/cart');
    } finally {
      if (!navigating) setAdding(false);
    }
  };

  const hasSecond = images.length > 1;

  return (
    <article className="group relative flex h-full min-w-0 flex-col transition-transform duration-200 ease-out motion-reduce:transition-none md:hover:-translate-y-1">
      <div className="relative aspect-[3/4] overflow-hidden rounded-[2px] bg-ds-concrete motion-reduce:transition-none">
        <Link href={href} aria-label={product.name} className="absolute inset-0 block">
          {images[0] && (
            <Image
              src={images[0]}
              alt={product.name}
              fill
              priority={priority}
              sizes="(min-width: 1536px) 18vw, (min-width: 1024px) 24vw, (min-width: 768px) 33vw, 50vw"
              className={cn(
                'object-cover transition duration-500',
                !hasSecond && 'lg:group-hover:scale-[1.05]',
                hasSecond && 'lg:group-hover:opacity-0',
                unavailable && 'opacity-50 grayscale'
              )}
            />
          )}
          {hasSecond && (
            <Image
              src={images[1]}
              alt=""
              fill
              sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 24vw, 0px"
              className={cn(
                'hidden object-cover opacity-0 transition duration-500 lg:block lg:group-hover:opacity-100',
                unavailable && 'grayscale'
              )}
            />
          )}
        </Link>

        {tag && (
          <span
            className={cn(
              'kv-tag pointer-events-none absolute left-0 top-3',
              tag === 'NEW' || tag === 'LIMITED DROP' ? 'bg-[var(--gold)]' : 'bg-[var(--ink)]'
            )}
          >
            {tag}
          </span>
        )}

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          aria-pressed={isWishlisted}
          className="group/wish absolute right-0 top-0 z-10 flex h-12 w-12 items-center justify-center text-[var(--ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ink)]"
        >
          {/* Same white circle as the homepage cards, so the heart reads over any photo. */}
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white transition group-active/wish:scale-90 motion-reduce:transition-none">
            <Heart className={cn('h-6 w-6', isWishlisted && 'fill-kv-gold text-kv-gold')} strokeWidth={1.8} />
          </span>
        </button>

        {unavailable && (
          <span className="kv-condensed pointer-events-none absolute left-1/2 top-1/2 max-w-[90%] -translate-x-1/2 -translate-y-1/2 bg-[var(--ink)] px-4 py-2 text-center text-[15px] tracking-[0.08em] text-white">
            {soldOutInFocus ? `Sold out in ${focusSizes.join(', ')}` : 'Sold out'}
          </span>
        )}

        {/* Touch screens: an always-visible "Add to cart" bar opens the size picker (there is no hover). */}
        {!fullySoldOut && !panelOpen && (
          <button
            type="button"
            onClick={() => setPanelOpen(true)}
            aria-expanded={panelOpen}
            aria-label={`Add ${product.name} to cart: choose a size`}
            className="kv-quick-touch-only kv-condensed absolute inset-x-0 bottom-0 z-20 flex h-10 items-center justify-center gap-1.5 bg-[var(--ink)] text-[15px] tracking-[0.08em] text-white"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            Add to cart
          </button>
        )}

        {/* Quick add: slides up on hover / keyboard focus (hover devices), or opened by the bar above (touch). */}
        <div
          data-open={panelOpen ? 'true' : undefined}
          className={cn('kv-quick absolute inset-x-0 bottom-0 z-10 bg-ds-ink p-3', panelOpen && 'pt-11')}
        >
          {panelOpen && (
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Close quick add"
              className="kv-quick-touch-only absolute right-1 top-1 z-10 flex h-9 w-9 items-center justify-center text-white"
            >
              <Plus className="h-[18px] w-[18px] rotate-45" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          {fullySoldOut ? (
            <button
              type="button"
              onClick={() => notify()}
              className="h-12 w-full border-2 border-white text-[13px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-white hover:text-ds-ink"
            >
              Notify me
            </button>
          ) : (
            <>
              <div className="mb-2 flex flex-wrap justify-center gap-2" role="group" aria-label="Choose size">
                {sizes.map((s) => {
                  const out = sizeQty(product, s) <= 0;
                  const on = size === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={out}
                      aria-pressed={on}
                      aria-label={out ? `${s}, sold out` : s}
                      onClick={() => pickSize(s)}
                      className={cn(
                        'relative h-9 min-w-[44px] overflow-hidden border px-2 text-[13px] font-semibold',
                        out
                          ? 'cursor-not-allowed border-white/30 bg-transparent text-white/40'
                          : on
                            ? 'border-white bg-white text-ds-ink'
                            : 'border-white/40 bg-transparent text-white hover:border-white'
                      )}
                    >
                      {s}
                      {out && (
                        <span
                          aria-hidden
                          className="absolute inset-0"
                          style={{
                            background:
                              'linear-gradient(to top right, transparent calc(50% - 0.5px), rgba(255,255,255,0.4) calc(50% - 0.5px), rgba(255,255,255,0.4) calc(50% + 0.5px), transparent calc(50% + 0.5px))',
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleAdd}
                disabled={adding || !size}
                className="kv-fill h-12 w-full bg-ds-signal text-[14px] font-bold uppercase tracking-[0.14em] text-white disabled:cursor-not-allowed disabled:bg-[#6B6B6B]"
                data-sweep="black"
              >
                {adding ? 'Checking stock…' : size ? 'Add to cart' : 'Choose a size'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-4">
        {/* Text hierarchy, strongest to quietest:
            1. name (bold, one line) over a hairline  2. category (larger, grey)  3. price  4. member-price pill
            then the small extras (brand, rating, colours) kept light. */}
        <Link
          href={href}
          title={product.name}
          className="block border-b border-[var(--line-2)] pb-2 text-[14px] font-bold leading-[1.3] text-[var(--ink)] transition-colors hover:border-[var(--ink)] lg:text-[15px]"
        >
          <span className="line-clamp-1">{product.name}</span>
        </Link>
        {/* Category on the left, colour dot(s) at the right end of the same row. */}
        <div className="flex items-center justify-between gap-2">
          {product.categoryLabel ? (
            <p className="line-clamp-1 min-w-0 flex-1 text-[14px] leading-5 text-[var(--soft)] lg:text-[15px]">
              {product.categoryLabel}
              {product.fit ? ` · ${product.fit}` : ''}
            </p>
          ) : (
            <span />
          )}
          <ColourDots colors={colors} status={colorStatus} onRetry={() => onRetryColors(product)} />
        </div>
        {memberInfo ? (
          <div className="flex flex-nowrap items-center gap-x-2">
            <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-[4px] border border-[rgba(213,0,28,0.18)] bg-[linear-gradient(90deg,rgba(213,0,28,0.12),rgba(255,184,77,0.22))] px-1.5 py-[3px] text-[11px] font-medium leading-4 text-[var(--ink)] md:px-2 md:text-[13px]">
              Member Price <strong className="font-bold tabular-nums">{formatINR(Math.round(memberInfo.memberPrice))}</strong>
            </span>
            <span className="whitespace-nowrap text-[11px] leading-4 text-[var(--ink)] line-through opacity-40 md:text-[13px]">{formatINR(price)}</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] lg:text-[17px]">
            <span className={cn('whitespace-nowrap font-bold', unavailable ? 'text-[var(--muted)]' : 'text-[var(--ink)]')}>{formatINR(price)}</span>
            {mrp && <span className="whitespace-nowrap text-[13px] text-[var(--soft)] line-through lg:text-[14px]">{formatINR(mrp)}</span>}
            {pct > 0 && <span className="whitespace-nowrap text-[13px] font-semibold text-[var(--gold)] lg:text-[14px]">{pct}% OFF</span>}
          </div>
        )}
        {/* Rating sits last (pinned to the bottom so rows line up); no extra padding, so no dead space below. */}
        <div className="mt-auto">
          <RatingLink slug={product.slug} rating={product.rating} reviewCount={product.reviewCount} />
        </div>
      </div>
      <WishlistLoginModal open={loginOpen} onClose={() => setLoginOpen(false)} product={{ name: product.name, image: product.images?.[0] }} />
    </article>
  );
}
