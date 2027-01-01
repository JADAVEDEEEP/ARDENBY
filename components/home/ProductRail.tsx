'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { ChevronLeft, ChevronRight } from 'lucide-react';

import { useMediaQuery } from '@/hooks/use-media-query';
import type { Product } from '@/types';

import { MobileArrivalsGrid } from './MobileArrivalsGrid';
import { ProductCard } from './ProductCard';
import { SectionHeader } from './ui/SectionHeader';

interface ProductRailProps {
  id: string;
  title: string;
  products: Product[];
  loading: boolean;
  error?: string;
  onRetry?: () => void;
  href?: string;
  /** Phones (below 768px): show 4 products in a still 2 x 2 grid instead of the swipe row, with a "View all" link to this address. */
  mobileGridHref?: string;
}

export function ProductSkeletonCard() {
  return (
    <div aria-hidden="true">
      <div className="kv-skeleton aspect-[3/4] rounded-lg" />
      {/* Mirrors the card's text block (name, category, price) so loading doesn't shift the page. */}
      <div className="pt-4">
        <div className="kv-skeleton mb-2 h-3 w-1/4" />
        <div className="kv-skeleton h-[22px] w-3/4" />
        <div className="kv-skeleton mt-2 h-5 w-1/2" />
        <div className="kv-skeleton mt-2 h-6 w-2/5" />
      </div>
    </div>
  );
}

/* Gap is 8px on phones, 12px from tablet up, where the first and last photo touch the screen edges. Mobile: 44% cards peek the next one. Tablet: 3 across. 1024px+: 4. 1600px+: 5.
 * Widths subtract the gaps: n columns have (n - 1) gaps of 12px. */
const ITEM =
  'w-[46%] shrink-0 md:w-[calc((100%-24px)/3)] lg:w-[calc((100%-36px)/4)] min-[1600px]:w-[calc((100%-48px)/5)]';

/** Full-width horizontal carousel: scroll-snap, swipe on touch, bare chevrons from tablet up, slides by itself one card at a time. */
/** Desktop and tablet: moves one slide (4 cards) every AUTO_MS; hover, focus or a hidden tab pauses it. */
const AUTO_MS = 4000;

/** Cards in the server HTML (enough to fill the widest screen); the rest are drawn after mount. */
const FIRST_PAINT = 6;

export function ProductRail({ id, title, products, loading, error, onRetry, href, mobileGridHref }: ProductRailProps) {
  const track = useRef<HTMLUListElement>(null);
  const [paused, setPaused] = useState(false);
  // Phones get the grid, wider screens the swipe row: only the one on screen is drawn once the size is known.
  const phone = useMediaQuery('(max-width: 767px)');
  const known = phone !== null;

  /** One card plus the gap, read from the layout so it follows the 3/4/5-across breakpoints. */
  const step = useCallback(() => {
    const el = track.current;
    const first = el?.children[0] as HTMLElement | undefined;
    const second = el?.children[1] as HTMLElement | undefined;
    if (!el || !first) return 0;
    return second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
  }, []);

  /** When the user last pressed an arrow, so the timer does not move the row again straight after. */
  const lastClick = useRef(0);

  /**
   * Moves one slide: the 4 cards on screen (3 on tablets, 5 on wide screens) are swapped for the next 4.
   * Positions are worked out from card numbers, so a click during a slide never lands between cards.
   * The last slide stops at the final card; one more click goes back to the start, and back from the start
   * goes to the last slide.
   */
  /** Where the row is heading (scrollLeft in px). A click during a slide works from this, not from mid-slide. */
  const target = useRef<number | null>(null);

  const move = useCallback(
    (dir: 1 | -1) => {
      const el = track.current;
      const size = step();
      if (!el || size <= 0) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 4) return;
      const from = target.current ?? el.scrollLeft;
      const perSlide = Math.max(1, Math.round(el.clientWidth / size));
      const atEnd = from >= max - 4;
      const atStart = from <= 4;
      const current = Math.round(from / size);
      let left: number;
      if (dir === 1) left = atEnd ? 0 : Math.min((current + perSlide) * size, max);
      else left = atStart ? max : Math.max(0, (atEnd ? Math.ceil(max / size) - perSlide : current - perSlide) * size);
      target.current = left;
      el.scrollTo({ left, behavior: 'smooth' });
    },
    [step],
  );

  // Once a slide ends (or the user swipes), the real position is the truth again.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let idle = 0;
    const settle = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        target.current = null;
      }, 150);
    };
    el.addEventListener('scroll', settle, { passive: true });
    return () => {
      el.removeEventListener('scroll', settle);
      window.clearTimeout(idle);
    };
  }, [loading, phone]);

  const press = (dir: 1 | -1) => {
    lastClick.current = Date.now();
    move(dir);
  };

  useEffect(() => {
    if (loading || paused || products.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastClick.current < AUTO_MS) return;
      move(1);
    }, AUTO_MS);
    return () => window.clearInterval(timer);
  }, [loading, paused, products.length, move]);

  if (!loading && !error && products.length === 0) return null;

  return (
    <section aria-labelledby={id} className="mx-auto w-full bg-kv-bg py-8 md:py-12">
      <div className="relative">
        <SectionHeader id={id} title={title} href={href} align="left-mobile" className={mobileGridHref ? 'kv-gutter kv-na-head kv-na-head-grid mb-4 md:mb-5' : 'kv-gutter kv-na-head md:mb-5'} />
        {mobileGridHref && (
          <Link
            href={mobileGridHref}
            aria-label={`View all ${title.toLowerCase()}`}
            className="absolute right-3 top-1/2 inline-flex min-h-[44px] -translate-y-1/2 items-center text-[14px] font-medium text-kv-ink underline underline-offset-4 md:hidden"
          >
            View All
          </Link>
        )}
      </div>

      {error && !loading ? (
        <div role="status" className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-[16px] text-kv-sub">{error}</p>
          {onRetry && (
            <button type="button" onClick={onRetry} className="kv-btn-ghost">
              Try again
            </button>
          )}
        </div>
      ) : (
        <>
        {mobileGridHref && phone !== false && (
          <MobileArrivalsGrid title={title} products={products} loading={loading} />
        )}
        {!(mobileGridHref && phone === true) && (
        <div
          className={mobileGridHref ? 'relative hidden md:block' : 'relative'}
          role="region"
          aria-roledescription="carousel"
          aria-label={title}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={(e) => { if (e.target.matches(':focus-visible')) setPaused(true); }}
          onBlur={() => setPaused(false)}
        >
          <button
            type="button"
            aria-label="Previous products"
            onClick={() => press(-1)}
            className="kv-rail-chev left-0 top-[calc(50%-48px)]"
          >
            <ChevronLeft className="h-9 w-9" strokeWidth={2.25} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next products"
            onClick={() => press(1)}
            className="kv-rail-chev right-0 top-[calc(50%-48px)]"
          >
            <ChevronRight className="h-9 w-9" strokeWidth={2.25} aria-hidden="true" />
          </button>

          <ul
            ref={track}
            className="kv-rail flex gap-2 overflow-x-auto px-2 pb-1 [scroll-padding-inline:8px] md:gap-3 md:px-0 md:pt-1 md:[scroll-padding-inline:0px]"
          >
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <li key={i} className={ITEM}>
                    <ProductSkeletonCard />
                  </li>
                ))
              : (known ? products : products.slice(0, FIRST_PAINT + 2)).map((product) => (
                  <li key={product.id} className={ITEM}>
                    <ProductCard product={product} variant="arrival" textClassName="md:px-3" />
                  </li>
                ))}
          </ul>

        </div>
        )}
        </>
      )}
    </section>
  );
}
