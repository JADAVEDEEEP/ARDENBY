'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { ArrowRight } from 'lucide-react';

import { jakarta } from '@/components/layout/jakarta-font';
import { useBanners } from '@/hooks/use-banners';
import { isSafeBannerLink, type PublicBanner } from '@/lib/banner-api';
import { cn } from '@/lib/utils';

import { withHeroArt } from './hero-banner-assets';
import { HeroArrows, HeroCopy, HeroIndicators, HeroPicture } from './HeroBannerParts';
import styles from './hero-banner.module.css';

/**
 * Desktop hero (lg and up; phones and tablets use the card in MobileHome). Cross-fading banners, each in the colours
 * and type of its own photo (hero-banner.module.css). The whole slide is the link.
 * Banners, their order and their links come from the public banner API (useBanners); withHeroArt adds photo, words, theme.
 */

/** A new banner every 3 seconds (requested 2026-12-14). */
const SLIDE_MS = 3000;
const SWIPE_PX = 50;

/** Shown while there is nothing to rotate (no live banners, or the API is down). */
const FALLBACK = { image: '/images/hero-black-tee.jpg', alt: 'Model wearing a KOVENIK black oversized graphic tee' };

function SlideLink({ banner, active, children }: { banner: PublicBanner; active: boolean; children: ReactNode }) {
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

export function HeroCarousel({ initialBanners = null }: { initialBanners?: PublicBanner[] | null } = {}) {
  useChromeHeight();
  const { banners, loading, error, retry } = useBanners(initialBanners);
  const [{ index, previous }, setPosition] = useState<{ index: number; previous: number | null }>({ index: 0, previous: null });
  const [tabHidden, setTabHidden] = useState(false);
  const [hovered, setHovered] = useState(false);
  const paused = tabHidden || hovered;
  // Bumped when the visitor picks a banner, so the chosen one gets its full time.
  const [restart, setRestart] = useState(0);
  // The other photos are fetched once the first one is on screen.
  const [warm, setWarm] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const swipe = useRef<{ x: number; moved: boolean } | null>(null);

  // A banner whose picture will not load is skipped instead of showing a hole.
  const slides = banners.map(withHeroArt).filter((b) => !failed.has(b.id));
  const count = slides.length;
  // The list can shrink (a picture failed, a banner expired), so the index is always read within it.
  const current = count > 0 ? index % count : 0;

  const goTo = useCallback((to: number) => {
    setPosition((p) => (p.index === to ? p : { index: to, previous: p.index }));
  }, []);

  const choose = (to: number) => {
    goTo(to);
    setRestart((n) => n + 1);
  };

  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setTimeout(() => goTo((current + 1) % count), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [count, current, paused, restart, goTo]);

  // No rotation while the tab is in the background.
  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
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
      choose((current + (dx < 0 ? 1 : count - 1)) % count);
    }
  };

  if (loading) {
    return (
      <section aria-label="Featured collection" className={cn(styles.hero, 'bg-white')}>
        <h1 className="sr-only">KOVENIK: art you can wear</h1>
        <div className="absolute inset-0 animate-pulse bg-[#1b1f24] motion-reduce:animate-none" role="status" aria-label="Loading banners">
          <span className="sr-only">Loading banners</span>
        </div>
      </section>
    );
  }

  if (count === 0) {
    // Empty list or API down: a static campaign photo that still leads into the shop, never a blank box.
    return (
      <section aria-label="Featured collection" className={cn(styles.hero, 'bg-[#0a0a0a]')}>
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
      className={cn(jakarta.variable, styles.hero, 'touch-pan-y select-none bg-white')}
      // Mouse only: a touch must not leave the carousel stuck on pause.
      onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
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

      {slides.map((banner, i) => {
        const active = i === current;
        return (
          <div
            key={banner.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={!active}
            data-state={active ? 'active' : i === previous ? 'previous' : 'idle'}
            data-still={previous === null}
            className={cn(styles.slide, styles.stage, styles[banner.theme ?? ''], banner.side === 'right' && styles.right)}
          >
            <SlideLink banner={banner} active={active}>
              <div className={styles.frame}>
                {(active || warm) && (
                  <HeroPicture
                    banner={banner}
                    layout="desktop"
                    alt={banner.name}
                    priority={i === 0}
                    onLoad={() => setWarm(true)}
                    onError={() => setFailed((prevSet) => new Set(prevSet).add(banner.id))}
                  />
                )}
              </div>
              {banner.title?.trim() && (
                <>
                  <div aria-hidden="true" className={styles.scrim} />
                  <HeroCopy banner={banner}>
                    <span className={styles.button}>
                      {banner.buttonText || 'Shop now'}
                      <ArrowRight aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2.2} />
                    </span>
                  </HeroCopy>
                </>
              )}
            </SlideLink>
          </div>
        );
      })}

      {count > 1 && (
        <>
        <HeroArrows onPrev={() => choose((current + count - 1) % count)} onNext={() => choose((current + 1) % count)} />
        <HeroIndicators banners={slides} current={current} onSelect={choose} />
        </>
      )}
    </section>
  );
}
