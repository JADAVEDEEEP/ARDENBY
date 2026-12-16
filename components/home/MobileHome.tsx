'use client';

import { useEffect, useMemo, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { ArrowRight, Bell } from 'lucide-react';

import { useBanners } from '@/hooks/use-banners';
import { apiUrl } from '@/lib/api-url';
import { isSafeBannerLink } from '@/lib/banner-api';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Product } from '@/types';

import { withHeroArt } from './hero-banner-assets';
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

type HeroSlide = { id: string; image: string; focus: string; title: string; subtitle: string; href: string };

/** Shown until the banner API answers, or if it has no live banners. */
const HERO_FALLBACK: HeroSlide = {
  id: 'fallback',
  image: '/images/hero-new/exclusive-offers.jpg',
  focus: '30%',
  title: 'Up to 50% OFF',
  subtitle: 'Limited time offer',
  href: '/shop?sale=1',
};

/** Hero card: the live banners (same list and order as the desktop carousel), cross-fading every 3 seconds. */
function HeroCard() {
  const { banners } = useBanners();
  const slides = useMemo<HeroSlide[]>(() => {
    const live = banners.map(withHeroArt).map((b) => ({
      id: b.id,
      image: b.mobileImageUrl || b.imageUrl,
      focus: b.focus ?? '50%',
      title: b.title || b.name,
      subtitle: b.subtitle || '',
      href: isSafeBannerLink(b.linkUrl) && b.linkUrl.startsWith('/') ? b.linkUrl : '/shop',
    }));
    return live.length ? live : [HERO_FALLBACK];
  }, [banners]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const active = index % count;

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), HERO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  const slide = slides[active];

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Offers"
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative h-[184px] overflow-hidden rounded-[20px] mh-r20 bg-[#0B0B0B] shadow-[0_12px_28px_rgba(11,11,11,0.18)]"
    >
      <div className="absolute inset-y-0 left-[28%] right-0">
        {slides.map((s, i) => (
          <Image
            key={s.id}
            src={s.image}
            alt=""
            fill
            priority={i === 0}
            loading={i === 0 ? undefined : 'eager'}
            sizes="(max-width: 1024px) 72vw, 1px"
            className="object-cover transition-opacity duration-700 ease-out"
            style={{ objectPosition: `${s.focus} 50%`, opacity: i === active ? 1 : 0 }}
          />
        ))}
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: 'linear-gradient(90deg, #0B0B0B 30%, rgba(11,11,11,0.6) 55%, rgba(11,11,11,0) 80%)' }}
      />
      <div key={slide.id} className="relative flex h-full flex-col items-start justify-center px-[18px] py-4" aria-live="polite">
        <p className="max-w-[200px] text-[36px] leading-[0.92] text-white" style={DISPLAY}>
          {slide.title}
        </p>
        {slide.subtitle && (
          <p className="mt-1.5 line-clamp-2 max-w-[180px] text-[11px] font-medium leading-snug text-[#CFCFCF]">{slide.subtitle}</p>
        )}
        <Link
          href={slide.href}
          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full mh-pill bg-[#E10600] px-4 text-[13px] font-bold text-white transition-transform active:scale-[0.97]"
        >
          Shop Now
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.4} />
        </Link>
      </div>
      {count > 1 && (
        <div className="absolute bottom-2 right-3 flex items-center">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show banner ${i + 1} of ${count}`}
              aria-current={i === active ? 'true' : undefined}
              className="flex h-6 items-center px-[3px]"
            >
              <span
                className={cn(
                  'block h-1 rounded-full mh-pill transition-all duration-300',
                  i === active ? 'w-[18px] bg-white' : 'w-1 bg-white/45'
                )}
              />
            </button>
          ))}
        </div>
      )}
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

type MobileHomeProps = { products: Product[]; loading: boolean };

/** Phone home top: the greeting (signed-in only, 5 seconds), the rotating banner card and three best sellers. */
export function MobileHome({ products, loading }: MobileHomeProps) {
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
      <div className="mx-auto flex max-w-[480px] flex-col gap-4">
        <h1 className="sr-only">KOVENIK</h1>
        {/* Greeting row: signed-in customers only, shown for 5 seconds after the page opens, then it folds away. */}
        {firstName && (
          <div
            aria-hidden={!greetingOpen}
            className="grid transition-[grid-template-rows,opacity,margin] duration-500 ease-out"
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

        <HeroCard />

        {/* Best sellers */}
        <div className="mt-1.5 flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[26px] font-normal leading-none" style={DISPLAY}>
              Best Sellers
            </h2>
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
