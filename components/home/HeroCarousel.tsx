'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { useBanners } from '@/hooks/use-banners';
import { isSafeBannerLink, type PublicBanner } from '@/lib/banner-api';
import { cn } from '@/lib/utils';

import { withHeroArt } from './hero-banner-assets';

/**
 * Full-width banner carousel. Each slide is only the banner picture (edge to edge) and the whole slide is the link.
 * Banners come from the existing public banner API (useBanners): imageUrl (desktop), mobileImageUrl, linkUrl, name.
 * Desktop box is 12:5, mobile box is 4:5; a banner without a mobile picture shows its desktop picture, cropped to cover.
 */

const SLIDE_MS = 5000;
const SWIPE_PX = 50;
const MOBILE_QUERY = '(max-width: 767px)';
/** Fixed ratio on the wrapper, so nothing shifts when pictures arrive. */
// Desktop: 12:5, but never taller than what is left under the announcement bar + navbar (7rem), so banner, text,
// button and dots all fit in one 100% zoom screen.
const BOX = 'relative w-full aspect-[4/5] md:aspect-[12/5] md:max-h-[calc(100svh-7rem)]';

/** Shown while there is nothing to rotate (no live banners, or the API is down). */
const FALLBACK = { image: '/images/hero-black-tee.jpg', alt: 'Model wearing a KOVENIK black oversized graphic tee' };

const ARROW =
  'kv-round absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow-md transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:h-11 md:w-11';

function Arrow({ dir, onClick }: { dir: 'prev' | 'next'; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir === 'prev' ? 'Previous banner' : 'Next banner'}
      className={cn(ARROW, dir === 'prev' ? 'left-3 md:left-5' : 'right-3 md:right-5')}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={dir === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  );
}

function SlideLink({ banner, active, children }: { banner: PublicBanner; active: boolean; children: React.ReactNode }) {
  const className = 'absolute inset-0 block focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white';
  if (!isSafeBannerLink(banner.linkUrl)) return <div className={className}>{children}</div>;
  const common = { className, tabIndex: active ? 0 : -1, 'aria-label': banner.name, draggable: false } as const;
  if (banner.linkUrl.startsWith('/')) {
    return (
      <Link href={banner.linkUrl} {...common}>
        {children}
      </Link>
    );
  }
  return (
    <a href={banner.linkUrl} target="_blank" rel="noopener noreferrer" {...common}>
      {children}
    </a>
  );
}

export function HeroCarousel() {
  const { banners, loading, error, retry } = useBanners();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const swipe = useRef<{ x: number; moved: boolean } | null>(null);

  // A banner whose picture will not load is skipped instead of showing a hole.
  const slides = banners.map(withHeroArt).filter((b) => !failed.has(b.id));
  const count = slides.length;
  const current = count > 0 ? Math.min(index, count - 1) : 0;

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const size = window.matchMedia(MOBILE_QUERY);
    const update = () => {
      setReduceMotion(motion.matches);
      setMobile(size.matches);
    };
    update();
    motion.addEventListener('change', update);
    size.addEventListener('change', update);
    return () => {
      motion.removeEventListener('change', update);
      size.removeEventListener('change', update);
    };
  }, []);

  const go = useCallback(
    (to: number) => {
      if (count > 0) setIndex(((to % count) + count) % count);
    },
    [count]
  );

  // Re-armed after every slide change, so using an arrow or dot restarts the countdown.
  useEffect(() => {
    if (count < 2 || paused || reduceMotion) return;
    const timer = window.setTimeout(() => go(current + 1), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [count, paused, reduceMotion, current, go]);

  // No rotation while the tab is in the background.
  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const onPointerDown = (event: ReactPointerEvent) => {
    swipe.current = { x: event.clientX, moved: false };
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start || count < 2) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) >= SWIPE_PX) {
      swipe.current = { x: 0, moved: true };
      go(current + (dx < 0 ? 1 : -1));
    }
  };

  if (loading) {
    return (
      <section aria-label="Featured collection" className={cn(BOX, 'overflow-hidden bg-[#0a0a0a]')}>
        <h1 className="sr-only">KOVENIK: art you can wear</h1>
        <div className="absolute inset-0 animate-pulse bg-white/[0.06] motion-reduce:animate-none" role="status" aria-label="Loading banners">
          <span className="sr-only">Loading banners</span>
        </div>
      </section>
    );
  }

  if (count === 0) {
    // Empty list or API down: a static campaign photo that still leads into the shop, never a blank box.
    return (
      <section aria-label="Featured collection" className={cn(BOX, 'overflow-hidden bg-[#0a0a0a]')}>
        <h1 className="sr-only">KOVENIK: art you can wear</h1>
        <Link href="/shop" className="absolute inset-0 block" aria-label="Shop KOVENIK">
          <Image src={FALLBACK.image} alt={FALLBACK.alt} fill priority sizes="100vw" className="object-cover object-[50%_25%]" />
        </Link>
        {error && (
          <button
            type="button"
            role="alert"
            onClick={retry}
            className="absolute bottom-3 right-3 z-10 min-h-[44px] rounded-md bg-black/70 px-4 text-[13px] font-bold uppercase tracking-[0.08em] text-white hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            Banners unavailable. Retry
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Featured collection"
      aria-roledescription="carousel"
      className={cn(BOX, 'touch-pan-y select-none overflow-hidden bg-[#0a0a0a]')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipe.current = null)}
      onClickCapture={(event) => {
        // A swipe must not also open the banner's link.
        if (swipe.current?.moved) {
          event.preventDefault();
          event.stopPropagation();
          swipe.current = null;
        }
      }}
    >
      <h1 className="sr-only">KOVENIK: art you can wear</h1>

      <div aria-live={paused ? 'polite' : 'off'}>
        {slides.map((banner, i) => {
          const active = i === current;
          const first = i === 0;
          // Only the visible slide and its neighbours are fetched; the rest stay lazy.
          const near = active || i === (current + 1) % count || i === (current - 1 + count) % count;
          const src = mobile && banner.mobileImageUrl ? banner.mobileImageUrl : banner.imageUrl;
          return (
            <div
              key={banner.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={!active}
              className={cn(
                'absolute inset-0 transition-opacity duration-[400ms] ease-out motion-reduce:transition-none',
                active ? 'z-[1] opacity-100' : 'pointer-events-none z-0 opacity-0'
              )}
            >
              <SlideLink banner={banner} active={active}>
                {(first || near) && (
                  <>
                  <Image
                    src={src}
                    alt={banner.name}
                    fill
                    priority={first}
                    loading={first ? undefined : 'lazy'}
                    sizes="100vw"
                    draggable={false}
                    onError={() => setFailed((prev) => new Set(prev).add(banner.id))}
                    className="object-cover"
                    style={{ objectPosition: `${mobile ? banner.focus ?? '50%' : '50%'} 0%` }}
                  />
                  </>
                )}
                {banner.title?.trim() && (
                  <>
                    {/* Soft dark gradient behind the text, only when the banner has a title. */}
                    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent', banner.side === 'right' ? 'md:bg-gradient-to-l' : 'md:bg-gradient-to-r', 'md:from-black/70 md:via-black/30 md:to-transparent')} />
                    <div className={cn('pointer-events-none absolute inset-x-5 bottom-10 text-left text-white md:inset-x-auto md:bottom-auto md:top-1/2 md:max-w-[40%] md:-translate-y-1/2', banner.side === 'right' ? 'md:right-16 lg:right-24' : 'md:left-16 lg:left-24')}>
                      <p className="kv-hero-fonts kv-condensed text-[clamp(34px,5.2vw,76px)] uppercase leading-[0.95]">
                        <span className="block text-ds-signal">{banner.title.trim().split(/\s+/)[0]}</span>
                        <span className="block">{banner.title.trim().split(/\s+/).slice(1).join(' ')}</span>
                      </p>
                      {banner.subtitle && <p className="mt-2 line-clamp-2 text-[15px] leading-snug md:mt-3 md:text-[clamp(15px,1.4vw,21px)]">{banner.subtitle}</p>}
                      <span className="mt-4 inline-flex min-h-[44px] items-center bg-ds-signal px-6 text-[14px] font-bold uppercase tracking-[0.1em] text-white md:mt-5">
                        {banner.buttonText || 'Shop now'} <span aria-hidden="true" className="ml-2">→</span>
                      </span>
                    </div>
                  </>
                )}
              </SlideLink>
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <Arrow dir="prev" onClick={() => go(current - 1)} />
          <Arrow dir="next" onClick={() => go(current + 1)} />
          <div className="pointer-events-none absolute inset-x-0 bottom-1 z-10 flex justify-center md:bottom-3">
            <div className="pointer-events-auto flex items-center" role="group" aria-label="Choose banner">
              {slides.map((banner, i) => (
                <button
                  key={banner.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show banner ${i + 1} of ${count}: ${banner.name}`}
                  aria-current={i === current}
                  className="flex h-8 w-6 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span
                    className={cn(
                      'kv-round block h-2 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.25)] transition-[width,background-color] duration-300 motion-reduce:transition-none',
                      i === current ? 'w-6 bg-ds-signal' : 'w-2 bg-white/80 hover:bg-white'
                    )}
                  />
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
