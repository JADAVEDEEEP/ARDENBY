'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import Link from 'next/link';

import { ArrowRight, Bell } from 'lucide-react';

import { useBanners } from '@/hooks/use-banners';
import { apiUrl } from '@/lib/api-url';
import { isSafeBannerLink, type PublicBanner } from '@/lib/banner-api';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Product } from '@/types';

import styles from './hero-banner.module.css';
import { withHeroArt, type HeroBanner } from './hero-banner-assets';
import { HeroArrows, HeroCopy, HeroIndicators, HeroPicture } from './HeroBannerParts';
import { PRODUCT_FALLBACK_IMAGE } from './home-assets';
import { jakarta } from '@/components/layout/jakarta-font';

import { bebas } from './mobile-home-fonts';
import { SafeImage } from './ui/SafeImage';

/* Mobile app-style home (below lg only). Desktop keeps the existing hero and sections.
 * Palette: ink #0B0B0B, white, greys #F2F2F2 / #8A8A8A, signal #E10600 as the only accent.
 * Small grey text uses #6E6E6E: #8A8A8A on white is under 4.5:1. */

const DISPLAY = { fontFamily: 'var(--font-mh-display)', letterSpacing: '0.02em' } as const;

/** Card surfaces for the three best sellers, in order. */
const CARD_TONES = [
  { card: 'bg-[#F2F2F2] text-[#0B0B0B] shadow-[0_6px_16px_rgba(11,11,11,0.06)]', photo: 'bg-white' },
  { card: 'bg-[#E10600] text-white shadow-[0_8px_18px_rgba(225,6,0,0.25)]', photo: 'bg-white/90' },
  { card: 'bg-[#0B0B0B] text-white shadow-[0_8px_18px_rgba(11,11,11,0.2)]', photo: 'bg-[#1C1C1C]' },
];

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

/** How many best sellers the moving row holds (three show at a time). */
const BEST_SELLER_COUNT = 8;
/** How long the highlight stays on each best seller before moving to the next. */
const LIGHT_STEP_MS = 1000;

/**
 * Best sellers as an endless marquee: the list is drawn twice and slides left forever (CSS, .kv-mh-marquee in
 * globals.css), while a highlight lights the cards up one by one. Hovering or focusing a card lights it and
 * pauses the row; touching pauses it too. Reduced motion: no slide, no moving highlight, a normal swipe row.
 */
function BestSellerMarquee({ products }: { products: Product[] }) {
  const [lit, setLit] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || products.length < 2) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setLit((i) => (i + 1) % products.length);
    }, LIGHT_STEP_MS);
    return () => window.clearInterval(id);
  }, [products.length]);

  // About 4.5 seconds per card keeps the slide calm whatever the number of cards.
  const duration = `${Math.max(12, products.length * 4.5)}s`;

  return (
    <div
      className="kv-mh-marquee -mx-5 overflow-hidden py-3"
      data-held={held}
      onPointerDown={() => setHeld(true)}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onPointerLeave={() => setHeld(false)}
    >
      <ul className="kv-mh-marquee-track flex w-max" style={{ animationDuration: duration }} aria-label="Best sellers">
        {[0, 1].map((copy) =>
          products.map((p, i) => {
            const tone = CARD_TONES[i % CARD_TONES.length];
            const dup = copy === 1;
            return (
              <li key={`${copy}-${p.id}`} className={cn('w-[122px] shrink-0 pl-2.5', dup && 'kv-mh-marquee-dup')} aria-hidden={dup || undefined}>
                <Link
                  href={`/product/${p.slug}`}
                  tabIndex={dup ? -1 : undefined}
                  data-lit={i === lit}
                  className={cn('kv-mh-bs flex h-full min-w-0 flex-col overflow-hidden rounded-[20px] mh-r20', tone.card)}
                >
                  <div className="px-1.5 pt-1.5">
                    <div className={cn('relative h-[104px] overflow-hidden rounded-[15px] mh-r15', tone.photo)}>
                      <SafeImage
                        src={p.images?.[0] || PRODUCT_FALLBACK_IMAGE}
                        fallback={PRODUCT_FALLBACK_IMAGE}
                        alt={dup ? '' : p.name}
                        fill
                        sizes="112px"
                        // The row moves by itself, so photos must be ready before their card slides in.
                        loading="eager"
                        className="object-cover"
                      />
                    </div>
                  </div>
                  <div className="px-2.5 pb-2.5 pt-1.5">
                    <p className="truncate text-[11px] font-semibold leading-tight">{p.name}</p>
                    <p className="mt-0.5 text-[22px] leading-none" style={DISPLAY}>
                      {formatINR(p.price)}
                    </p>
                  </div>
                </Link>
              </li>
            );
          }),
        )}
      </ul>
    </div>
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
            <ul className="-mx-5 flex gap-2.5 overflow-hidden px-5 py-3">
              {CARD_TONES.map((tone, i) => (
                <li key={i} className="w-[112px] shrink-0">
                  <div className={cn('h-[168px] animate-pulse rounded-[20px] mh-r20', tone.card)} />
                </li>
              ))}
            </ul>
          ) : (
            <BestSellerMarquee products={bestSellers} />
          )}
        </div>
      </div>
    </section>
  );
}
