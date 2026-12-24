'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import Link from 'next/link';

import { ArrowRight, Bell, Heart } from 'lucide-react';

import { useBanners } from '@/hooks/use-banners';
import { apiUrl } from '@/lib/api-url';
import { isSafeBannerLink, type PublicBanner } from '@/lib/banner-api';
import { discountPercent, formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Product } from '@/types';

import styles from './hero-banner.module.css';
import { withHeroArt, type HeroBanner } from './hero-banner-assets';
import { HeroArrows, HeroCopy, HeroIndicators, HeroPicture } from './HeroBannerParts';
import { PRODUCT_FALLBACK_IMAGE } from './home-assets';
import { jakarta } from '@/components/layout/jakarta-font';

import { CardPrice } from '@/components/membership/member-price-tag';
import { WishlistLoginModal } from '@/components/product/product-card';
import { useWishlistToggle } from '@/hooks/use-wishlist-toggle';

import { bebas } from './mobile-home-fonts';
import { SafeImage } from './ui/SafeImage';

/* Mobile app-style home (below lg only). Desktop keeps the existing hero and sections.
 * Palette: ink #0B0B0B, white, greys #F2F2F2 / #8A8A8A, signal #E10600 as the only accent.
 * Small grey text uses #6E6E6E: #8A8A8A on white is under 4.5:1. */

const DISPLAY = { fontFamily: 'var(--font-mh-display)', letterSpacing: '0.02em' } as const;

function greetingFor(hour: number) {
  if (hour < 12) return 'Good Morning!';
  if (hour < 17) return 'Good Afternoon!';
  return 'Good Evening!';
}

/** First name of the signed-in customer, or null for guests. Re-reads when the navbar signs in or out. */
function useFirstName() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const token = localStorage.getItem('ardenby_token');
      if (!token) {
        if (!cancelled) setName(null);
        return;
      }
      try {
        const res = await fetch(apiUrl('/api/users/me'), { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        const raw = data?.user || data?.data || data;
        const full = String(raw?.full_name || raw?.fullName || raw?.name || '').trim();
        if (!cancelled) setName(full ? full.split(/\s+/)[0] : null);
      } catch {
        if (!cancelled) setName(null);
      }
    };
    load();
    window.addEventListener('ardenby-auth-changed', load);
    return () => {
      cancelled = true;
      window.removeEventListener('ardenby-auth-changed', load);
    };
  }, []);
  return name;
}

/** Same timing as the desktop hero carousel (HeroCarousel.tsx SLIDE_MS). */
const HERO_SLIDE_MS = 3000;

/** Shown until the banner API answers, or if it has no live banners. */
const HERO_FALLBACK: HeroBanner = {
  ...withHeroArt({ id: 'fallback', name: 'Exclusive Offers', imageUrl: '', mobileImageUrl: null, linkUrl: '/shop?sale=1', sortOrder: 0 }),
  title: 'Up to 50% OFF',
  subtitle: 'Limited time offer',
};

const SWIPE_PX = 40;

/** Hero card: the live banners (same list, order and themes as the desktop carousel), cross-fading every 3 seconds. */
function HeroCard({ initialBanners }: { initialBanners: PublicBanner[] | null }) {
  const { banners } = useBanners(initialBanners);
  const slides = useMemo<HeroBanner[]>(() => (banners.length ? banners.map(withHeroArt) : [HERO_FALLBACK]), [banners]);

  const [{ index, previous }, setPosition] = useState<{ index: number; previous: number | null }>({ index: 0, previous: null });
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const paused = focused || hovered;
  const touchX = useRef<number | null>(null);
  const count = slides.length;
  const active = index % count;
  // Photos are fetched as they are needed: the one on screen and the next one, not all five up front.
  const [wanted, setWanted] = useState<Set<number>>(() => new Set([0, 1]));
  useEffect(() => {
    setWanted((w) => (w.has(active) && w.has((active + 1) % count) ? w : new Set(Array.from(w).concat([active, (active + 1) % count]))));
  }, [active, count]);

  const goTo = useCallback((to: number) => {
    setPosition((p) => (p.index === to ? p : { index: to, previous: p.index }));
  }, []);

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setTimeout(() => goTo((active + 1) % count), HERO_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [count, active, paused, goTo]);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Offers"
      // Keyboard focus holds the banner; a tap on an indicator does not.
      onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
      // Mouse only: a touch must not leave the carousel stuck on pause.
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = touchX.current === null ? 0 : e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (count > 1 && Math.abs(dx) >= SWIPE_PX) goTo((active + (dx < 0 ? 1 : count - 1)) % count);
      }}
      className="touch-pan-y"
    >
      <div className={cn(styles.card, 'overflow-hidden rounded-[20px] mh-r20 shadow-[0_6px_16px_rgba(11,11,11,0.14)]')}>
        {slides.map((banner, i) => (
          <div
            key={banner.id}
            aria-hidden={i !== active}
            data-state={i === active ? 'active' : i === previous ? 'previous' : 'idle'}
            data-still={previous === null}
            className={cn(styles.slide, styles.stage, styles[banner.theme ?? ''], banner.side === 'right' && styles.right)}
          >
            <div className={styles.frame}>
              {wanted.has(i) && <HeroPicture banner={banner} layout="compact" alt="" priority={i === 0} />}
            </div>
            <div aria-hidden="true" className={styles.scrim} />
            <HeroCopy banner={banner.title ? banner : { ...banner, title: banner.name }}>
              <Link
                href={isSafeBannerLink(banner.linkUrl) && banner.linkUrl.startsWith('/') ? banner.linkUrl : '/shop'}
                tabIndex={i === active ? undefined : -1}
                className={cn(styles.button, 'rounded-full mh-pill')}
              >
                Shop Now
                <ArrowRight aria-hidden="true" className="h-4 w-4" strokeWidth={2.4} />
              </Link>
            </HeroCopy>
          </div>
        ))}
        {count > 1 && (
          <HeroArrows onPrev={() => goTo((active + count - 1) % count)} onNext={() => goTo((active + 1) % count)} />
        )}
        {count > 1 && <HeroIndicators banners={slides} current={active} onSelect={goTo} />}
      </div>
    </div>
  );
}

const openAccount = () => window.dispatchEvent(new Event('kovenik:open-account'));

/** How many best sellers are fetched for the phone home. */
const BEST_SELLER_COUNT = 8;
/** Fit wording, as on the shop cards. */
const FIT_LABEL: Record<string, string> = { Oversized: 'Oversized fit', Regular: 'Regular fit', Relaxed: 'Relaxed fit' };

/** Best sellers shown in the phone grid: two rows of two. */
const BEST_SELLER_GRID = 4;

/**
 * One best seller card, laid out like an app product tile: a rounded photo that fills the card's full width,
 * a black price pill on its lower left, a heart in a white cut-out corner, the name on two lines, then the
 * KOVENIK MEMBER price (shield + price) and the colour dots. Photo and name link to the product; the heart is its
 * own button beside those links, never inside one.
 */
function BestSellerCard({ product }: { product: Product }) {
  const { isWishlisted, toggle, loginModalOpen, closeLoginModal } = useWishlistToggle(product);
  const href = `/product/${product.slug}`;
  const price = Number(product.price) || 0;
  const mrp = Number(product.mrp) || 0;
  const discount = mrp > price && price > 0 ? discountPercent(mrp, price) : 0;
  const meta = [product.categoryLabel, FIT_LABEL[product.fit]].filter(Boolean).join(' · ');

  return (
    <article className="kv-mh-bs flex h-full min-w-0 flex-col text-[#0B0B0B]">
      {/* 3:4 matches the product photos, so cover fills the full width with next to no crop. */}
      <div className="kv-bs-photo relative aspect-[3/4] w-full overflow-hidden bg-[#F1F1F1]">
        <Link href={href} aria-label={product.name} className="absolute inset-0 block">
          <SafeImage
            src={product.images?.[0] || PRODUCT_FALLBACK_IMAGE}
            fallback={PRODUCT_FALLBACK_IMAGE}
            alt={product.name}
            fill
            sizes="50vw"
            draggable={false}
            className="object-cover object-top"
          />
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          className="kv-bs-heart absolute right-0 top-0 z-10 flex h-9 w-9 items-center justify-center bg-white"
        >
          <Heart
            className={cn('h-[18px] w-[18px]', isWishlisted ? 'fill-[#E10600] text-[#E10600]' : 'text-[#0B0B0B]')}
            strokeWidth={1.8}
          />
        </button>
        <span className="kv-bs-pill pointer-events-none absolute bottom-2 left-2 bg-[#0B0B0B] px-2.5 py-1 text-[12px] font-bold leading-none text-white tabular-nums">
          {formatINR(product.price)}
        </span>
      </div>

      {/* Text block copied from the shop card (ProductCard, catalog variant): bold name over a hairline, type and
          fit, then the member price pill with the struck-out MRP. */}
      <div className="flex flex-1 flex-col pt-3">
        <Link href={href} tabIndex={-1} className="block border-b border-kv-line pb-2">
          <h3 title={product.name} className="kv-card-title line-clamp-1 text-[14px] font-bold leading-[1.35] text-kv-ink">
            {product.name}
          </h3>
        </Link>
        {meta && <p className="mt-2 line-clamp-1 text-[13px] leading-5 text-kv-sub">{meta}</p>}
        <CardPrice productId={product.id} price={price} mrp={mrp} discount={discount} pill className="mt-2" />
      </div>

      <WishlistLoginModal open={loginModalOpen} onClose={closeLoginModal} product={{ name: product.name, image: product.images?.[0] }} />
    </article>
  );
}

/** Best sellers as a still two-column grid (no marquee). "See all" above it opens the full list. */
function BestSellerGrid({ products }: { products: Product[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-5 pt-1" aria-label="Best sellers">
      {products.slice(0, BEST_SELLER_GRID).map((p) => (
        <li key={p.id} className="min-w-0">
          <BestSellerCard product={p} />
        </li>
      ))}
    </ul>
  );
}

/** Shop-by-type cards under the hero: real KOVENIK models cut out of their product photos
 *  (public/images/home-strip, made 2026-12-22 from kvk_102 / polo_101 / vip_101 / tt_101). */
const STRIP = [
  { label: 'T-Shirts', href: '/search?q=t-shirt', image: '/images/home-strip/tees.webp', inside: false },
  { label: 'Polos', href: '/search?q=polo', image: '/images/home-strip/polos.webp', inside: false },
  { label: 'Premium', href: '/shop?category=ardenby-premium', image: '/images/home-strip/premium.webp', inside: false },
  { label: 'Trousers', href: '/shop?category=bottom-wear', image: '/images/home-strip/trousers.webp', inside: true },
] as const;

function CollectionStrip() {
  return (
    <nav aria-label="Shop by type">
      <ul className="grid grid-cols-4 gap-2 pt-3">
        {STRIP.map((c) => (
          <li key={c.label} className="min-w-0">
            <Link href={c.href} className="group relative block aspect-[3/4] w-full">
              {/* Coloured card sits low; the model stands on it and his head rises above its top edge. */}
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 top-[18%] overflow-hidden rounded-[12px] mh-r12"
                style={{ background: 'linear-gradient(180deg, #E10600 0%, #F47A6E 45%, #FDECEA 100%)' }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={c.image}
                alt=""
                loading="eager"
                decoding="async"
                className={`absolute bottom-[18px] left-1/2 ${c.inside ? 'h-[63%]' : 'h-[94%]'} w-auto max-w-[118%] -translate-x-1/2 object-contain object-bottom transition-transform duration-300 group-hover:-translate-y-0.5`}
              />
              <span className="absolute inset-x-0 bottom-0 flex h-[22px] items-center justify-center rounded-b-[12px] mh-rb12 bg-white px-1 shadow-[0_-1px_0_rgba(11,11,11,0.06)]">
                <span className="truncate text-[9px] font-bold uppercase tracking-[0.06em] text-[#0B0B0B]">{c.label}</span>
              </span>
              <span className="pointer-events-none absolute inset-x-0 bottom-0 top-[18%] rounded-[12px] mh-r12 ring-1 ring-inset ring-black/5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

type MobileHomeProps = { products: Product[]; loading: boolean; initialBanners?: PublicBanner[] | null };

/** Phone home top: the greeting (signed-in only, 5 seconds), the rotating banner card and three best sellers. */
export function MobileHome({ products, loading, initialBanners = null }: MobileHomeProps) {
  const firstName = useFirstName();
  const bestSellers = useMemo(() => {
    const flagged = products.filter((p) => p.bestSeller);
    return (flagged.length >= 3 ? flagged : [...flagged, ...products.filter((p) => !p.bestSeller)]).slice(0, BEST_SELLER_COUNT);
  }, [products]);
  // Time-of-day greeting is set after mount so server and client HTML match.
  const [greeting, setGreeting] = useState('Good Afternoon!');
  useEffect(() => setGreeting(greetingFor(new Date().getHours())), []);
  // Open when a signed-in name arrives, fold away 5 seconds later.
  const [greetingOpen, setGreetingOpen] = useState(false);
  useEffect(() => {
    if (!firstName) return setGreetingOpen(false);
    setGreetingOpen(true);
    const timer = window.setTimeout(() => setGreetingOpen(false), 5000);
    return () => window.clearTimeout(timer);
  }, [firstName]);

  return (
    <section
      aria-label="Home"
      className={cn(bebas.variable, jakarta.variable, 'kv-mh bg-white px-5 pb-5 pt-4 text-[#0B0B0B] lg:hidden')}
      style={{ fontFamily: 'var(--font-mh-body)' }}
    >
      <div className="mx-auto flex max-w-[480px] flex-col gap-4 sm:max-w-none">
        <h1 className="sr-only">KOVENIK</h1>
        {/* Greeting row: signed-in customers only, shown for 5 seconds after the page opens, then it folds away. */}
        {firstName && (
          <div
            aria-hidden={!greetingOpen}
            className="mx-auto grid w-full max-w-[480px] transition-[grid-template-rows,opacity,margin] duration-500 ease-out"
            style={{
              gridTemplateRows: greetingOpen ? '1fr' : '0fr',
              opacity: greetingOpen ? 1 : 0,
              marginBottom: greetingOpen ? 0 : -16,
            }}
          >
        <div className="-m-1 flex min-h-0 items-center justify-between gap-3 overflow-hidden p-1">
          <div className="min-w-0">
            <p className="text-[15px] font-medium text-[#6E6E6E]">Hey {firstName},</p>
            <p className="mt-0.5 text-[38px] font-normal leading-none" style={DISPLAY}>
              {greeting}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/orders"
              tabIndex={greetingOpen ? undefined : -1}
              aria-label="Order updates"
              className="flex h-11 w-11 items-center justify-center rounded-full mh-pill bg-[#F2F2F2] text-[#0B0B0B] transition-colors hover:text-[#E10600]"
            >
              <Bell className="h-5 w-5" strokeWidth={1.8} />
            </Link>
            <button
              type="button"
              onClick={openAccount}
              tabIndex={greetingOpen ? undefined : -1}
              aria-label="Account"
              className="flex h-11 w-11 items-center justify-center rounded-full mh-pill bg-[#0B0B0B] text-white shadow-[0_0_0_2px_#fff,0_0_0_4px_#E10600]"
            >
              <span className="pt-0.5 text-[22px] leading-none" style={DISPLAY}>
                {firstName.charAt(0).toUpperCase()}
              </span>
            </button>
          </div>
        </div>
          </div>
        )}

        <HeroCard initialBanners={initialBanners} />

        <CollectionStrip />

        {/* Best sellers */}
        <div className="mx-auto mt-1.5 flex w-full max-w-[480px] flex-col gap-3">
          <div className="flex items-end justify-between">
            <h2 className="kv-section-title min-w-0 text-left">Best Sellers</h2>
            <Link href="/shop?collection=bestSeller" className="text-[13px] font-semibold text-[#6E6E6E] hover:text-[#E10600]">
              See all ›
            </Link>
          </div>
          {loading && bestSellers.length === 0 ? (
            <ul className="grid grid-cols-2 gap-x-3 gap-y-5 pt-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="min-w-0">
                  <div className="kv-bs-skel aspect-[3/4] w-full animate-pulse bg-[#F1F1F1]" />
                  <div className="mt-2 h-3 w-4/5 animate-pulse bg-[#F1F1F1]" />
                  <div className="mt-1.5 h-3 w-1/2 animate-pulse bg-[#F1F1F1]" />
                </li>
              ))}
            </ul>
          ) : (
            <BestSellerGrid products={bestSellers} />
          )}
        </div>
      </div>
    </section>
  );
}
