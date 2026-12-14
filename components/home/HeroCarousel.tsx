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
/** One slide-to-slide move: long enough to feel relaxed, short enough not to drag. */
const MOVE_MS = 700;
const EASE = 'cubic-bezier(0.45, 0, 0.2, 1)';
const SWIPE_PX = 50;
const MOBILE_QUERY = '(max-width: 767px)';
/** Fixed ratio on the wrapper, so nothing shifts when pictures arrive. */
// Desktop: fills exactly the screen left under the announcement bar + navbar (--kv-top, measured live below), so the
// banner is as big as it can be while the whole hero, dots included, stays on one 100% zoom screen. Mobile: 4:5.
const BOX = 'relative w-full aspect-[4/5] md:aspect-auto md:h-[calc(100svh-var(--kv-top))] md:min-h-[420px]';

/** Shown while there is nothing to rotate (no live banners, or the API is down). */
const FALLBACK = { image: '/images/hero-black-tee.jpg', alt: 'Model wearing a KOVENIK black oversized graphic tee' };

/** Plain white chevron, no plate (a soft shadow keeps it visible on light photos). */
const ARROW =
  'absolute top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center text-white opacity-90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] transition-opacity hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

function Arrow({ dir, onClick }: { dir: 'prev' | 'next'; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir === 'prev' ? 'Previous banner' : 'Next banner'}
      className={cn(ARROW, 'max-md:hidden', dir === 'prev' ? 'left-1 md:left-4' : 'right-1 md:right-4')}
    >
      <svg viewBox="0 0 24 24" className="h-7 w-7 md:h-8 md:w-8" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={dir === 'prev' ? 'M15 4l-8 8 8 8' : 'M9 4l8 8-8 8'} />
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

/** Keeps `--kv-top` (announcement bar + header height) equal to the real thing, bar open or closed. */
function useChromeHeight() {
  useEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      const header = document.querySelector<HTMLElement>('header.sticky');
      const bar = document.querySelector<HTMLElement>('[data-kv-bar]');
      if (!header) return;
      const total = Math.round(header.getBoundingClientRect().height + (bar ? bar.getBoundingClientRect().height : 0));
      if (total > 0) root.style.setProperty('--kv-top', `${total}px`);
    };
    measure();
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    const header = document.querySelector('header.sticky');
    if (header) resize?.observe(header);
    const bar = document.querySelector('[data-kv-bar]');
    if (bar) resize?.observe(bar);
    // Closing the bar removes it from the page, which a size observer cannot see: watch the flag it sets on <html>.
    const mutation = new MutationObserver(measure);
    mutation.observe(root, { attributes: true, attributeFilter: ['data-bar'] });
    window.addEventListener('resize', measure);
    return () => {
      resize?.disconnect();
      mutation.disconnect();
      window.removeEventListener('resize', measure);
      root.style.removeProperty('--kv-top');
    };
  }, []);
}

export function HeroCarousel() {
  useChromeHeight();
  const { banners, loading, error, retry } = useBanners();
  // Position on the track. The track holds every slide plus a copy of the first one at the end, so "next" from the
  // last slide moves forward onto the copy and then quietly jumps back to the real first slide (no rewind).
  const [pos, setPos] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const swipe = useRef<{ x: number; moved: boolean } | null>(null);

  // A banner whose picture will not load is skipped instead of showing a hole.
  const slides = banners.map(withHeroArt).filter((b) => !failed.has(b.id));
  const count = slides.length;
  const current = count > 0 ? Math.min(pos, count) % count : 0;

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

  const next = useCallback(() => {
    if (count < 2) return;
    if (reduceMotion) return setPos((p) => (Math.min(p, count - 1) + 1) % count);
    if (pos >= count) {
      // Still on the copy of the first slide (the loop-back has not happened yet): jump (unseen) to the real first
      // slide and move on from there, instead of ignoring the click.
      setAnimate(false);
      setPos(0);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        setAnimate(true);
        setPos(1);
      }));
      return;
    }
    setAnimate(true);
    setPos((p) => (p >= count ? p : p + 1));
  }, [count, reduceMotion, pos]);

  const prev = useCallback(() => {
    if (count < 2) return;
    if (reduceMotion) return setPos((p) => (Math.min(p, count - 1) - 1 + count) % count);
    if (pos === 0) {
      // Jump (unseen) to the copy of the first slide, then move back one: the last slide slides in from the left.
      setAnimate(false);
      setPos(count);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        setAnimate(true);
        setPos(count - 1);
      }));
      return;
    }
    setAnimate(true);
    setPos((p) => Math.max(0, Math.min(p, count) - 1));
  }, [count, reduceMotion, pos]);

  const goTo = useCallback((i: number) => {
    setAnimate(!reduceMotion);
    setPos(i);
  }, [reduceMotion]);

  // Landed on the copy of the first slide: once the move has finished, swap to the real one without animating.
  useEffect(() => {
    if (count === 0 || pos < count) return;
    const timer = window.setTimeout(() => {
      setAnimate(false);
      setPos(0);
    }, reduceMotion ? 0 : MOVE_MS);
    return () => window.clearTimeout(timer);
  }, [pos, count, reduceMotion]);

  // The list can shrink (a picture failed, a banner expired): keep the position on the track.
  useEffect(() => {
    if (count > 0 && pos > count) setPos(0);
  }, [count, pos]);

  // Re-armed after every slide change, so using an arrow or dot restarts the countdown.
  useEffect(() => {
    if (count < 2 || paused || reduceMotion) return;
    const timer = window.setTimeout(next, SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [count, paused, reduceMotion, pos, next]);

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
      if (dx < 0) next();
      else prev();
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
      className={cn(BOX, 'touch-pan-y select-none overflow-hidden bg-[#0a0a0a] max-md:bg-white')}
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

      <div
        aria-live={paused ? 'polite' : 'off'}
        className="absolute inset-x-0 bottom-7 top-0 flex will-change-transform md:bottom-0"
        style={{
          transform: `translate3d(${-pos * 100}%, 0, 0)`,
          transition: animate && !reduceMotion ? `transform ${MOVE_MS}ms ${EASE}` : 'none',
        }}
      >
        {[...slides, ...(count > 1 ? [slides[0]] : [])].map((banner, i) => {
          const copy = i === count;
          const real = copy ? 0 : i;
          const active = !copy && i === current;
          const first = i === 0;
          // Only the visible slide and its neighbours are fetched; the rest stay lazy.
          const near = real === current || real === (current + 1) % count || real === (current - 1 + count) % count;
          const src = mobile && banner.mobileImageUrl ? banner.mobileImageUrl : banner.imageUrl;
          return (
            <div
              key={copy ? `${banner.id}-copy` : banner.id}
              role={copy ? undefined : 'group'}
              aria-roledescription={copy ? undefined : 'slide'}
              aria-label={copy ? undefined : `${i + 1} of ${count}`}
              aria-hidden={!active}
              className="relative h-full w-full shrink-0"
            >
              <SlideLink banner={banner} active={active}>
                {(first || near) && (
                  <div className="absolute inset-0">
                  <Image
                    src={src}
                    alt={banner.name}
                    fill
                    priority={first}
                    loading={first ? undefined : 'lazy'}
                    sizes="100vw"
                    draggable={false}
                    onError={() => setFailed((prevSet) => new Set(prevSet).add(banner.id))}
                    className="object-cover"
                    style={{ objectPosition: `${mobile ? banner.focus ?? '50%' : '50%'} 0%` }}
                  />
                  </div>
                )}
                {banner.title?.trim() && (
                  <>
                    {/* Soft dark gradient behind the text, only when the banner has a title. */}
                    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_45%_at_50%_58%,rgba(0,0,0,0.68),transparent_78%)]', banner.side === 'right' ? 'md:bg-gradient-to-l' : 'md:bg-gradient-to-r', 'md:from-black/70 md:via-black/30 md:to-transparent')} />
                    {/* Flex wrapper: text sits at the bottom on mobile and is vertically centred on desktop. */}
                    <div className={cn('pointer-events-none absolute inset-0 flex items-center max-md:pt-[16%] md:pt-0', banner.side === 'right' && 'md:justify-end')}>
                    <div className={cn('mx-5 flex-1 text-center max-md:[text-shadow:0_2px_14px_rgba(0,0,0,0.6)] text-white md:mx-0 md:max-w-[40%] md:flex-none md:text-left', banner.side === 'right' ? 'md:mr-16 lg:mr-24' : 'md:ml-16 lg:ml-24')}>
                      <p className="kv-hero-fonts kv-condensed text-[clamp(44px,12vw,92px)] uppercase leading-[0.95] md:text-[clamp(38px,6vw,92px)]">
                        <span className="block text-ds-signal max-md:text-[0.62em] max-md:tracking-[0.06em]">{banner.title.trim().split(/\s+/)[0]}</span>
                        <span className="block">{banner.title.trim().split(/\s+/).slice(1).join(' ')}</span>
                      </p>
                      {banner.subtitle && <p className="line-clamp-2 leading-snug max-md:mt-2 max-md:block max-md:truncate max-md:text-[clamp(12px,3.6vw,15px)] max-md:font-medium md:mt-3 md:text-[clamp(15px,1.4vw,21px)]">{banner.subtitle}</p>}
                      <span className="mt-4 inline-flex min-h-[44px] items-center bg-ds-signal [text-shadow:none] md:inline-flex px-6 text-[14px] font-bold uppercase tracking-[0.1em] text-white md:mt-5">
                        {banner.buttonText || 'Shop now'} <span aria-hidden="true" className="ml-2">→</span>
                      </span>
                    </div>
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
          <Arrow dir="prev" onClick={prev} />
          <Arrow dir="next" onClick={next} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center md:bottom-3">
            <div className="pointer-events-auto flex items-center" role="group" aria-label="Choose banner">
              {slides.map((banner, i) => (
                <button
                  key={banner.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Show banner ${i + 1} of ${count}: ${banner.name}`}
                  aria-current={i === current}
                  className="flex h-8 w-6 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span
                    className={cn(
                      'kv-round block h-2 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.25)] transition-[width,background-color] duration-300 motion-reduce:transition-none',
                      i === current ? 'w-6 bg-ds-signal' : 'w-2 bg-[#0A0A0A]/25 md:bg-white/80 md:hover:bg-white'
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
