'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ChevronLeft, ChevronRight } from 'lucide-react';

import type { Product } from '@/types';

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
  /** Phones (below 768px): show the products as an endless marquee instead of the swipe row. */
  mobileMarquee?: boolean;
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

/* Gap is 16px (gap-4). Mobile: 44% cards peek the next one. Tablet: 3 across. 1024px+: 4. 1600px+: 5.
 * Widths subtract the gaps: n columns have (n - 1) gaps of 16px. */
const ITEM =
  'w-[46%] shrink-0 md:w-[calc((100%-32px)/3)] lg:w-[calc((100%-48px)/4)] min-[1600px]:w-[calc((100%-64px)/5)]';

/** Full-width horizontal carousel: scroll-snap, swipe/drag on touch, round arrows from tablet up, dots below. */
/**
 * Phones: the products drawn twice in a row that slides left forever (CSS .kv-mh-marquee in globals.css), with
 * rounded cards (.kv-na-round). Hover, focus or touch pauses it. The second copy is hidden from screen readers
 * and the keyboard. Reduced motion: no slide, a normal swipe row with one copy.
 */
function MobileMarquee({ title, products }: { title: string; products: Product[] }) {
  const [held, setHeld] = useState(false);
  // About 4.5 seconds per card keeps the slide calm whatever the number of products.
  const duration = `${Math.max(12, products.length * 4.5)}s`;
  return (
    <div
      className="kv-mh-marquee kv-na-round overflow-hidden py-1 md:hidden"
      data-held={held}
      onPointerDown={() => setHeld(true)}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onPointerLeave={() => setHeld(false)}
    >
      <ul className="kv-mh-marquee-track flex w-max" style={{ animationDuration: duration }} aria-label={title}>
        {[0, 1].map((copy) =>
          products.map((product) => (
            <li
              key={`${copy}-${product.id}`}
              className={copy === 1 ? 'kv-mh-marquee-dup w-[188px] shrink-0 pl-2' : 'w-[188px] shrink-0 pl-2'}
              {...(copy === 1 ? { 'aria-hidden': true, inert: '' } : {})}
            >
              <ProductCard product={product} variant="arrival" />
            </li>
          )),
        )}
      </ul>
    </div>
  );
}

export function ProductRail({ id, title, products, loading, error, onRetry, href, mobileMarquee = false }: ProductRailProps) {
  const track = useRef<HTMLUListElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    const count = Math.max(1, Math.ceil((el.scrollWidth - 4) / el.clientWidth));
    setPages(count);
    const max = el.scrollWidth - el.clientWidth;
    // Last dot is active when scrolled to the end, so it is reachable even when the last page is partial.
    setPage(max <= 0 ? 0 : el.scrollLeft >= max - 4 ? count - 1 : Math.min(count - 1, Math.round(el.scrollLeft / el.clientWidth)));
  }, []);

  useEffect(() => {
    update();
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, products, loading]);

  const scrollToPage = (index: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
  };

  const scrollByPage = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  };

  if (!loading && !error && products.length === 0) return null;

  return (
    <section aria-labelledby={id} className="mx-auto w-full bg-kv-bg py-8 md:py-12">
      <SectionHeader id={id} title={title} href={href} align="left-mobile" className="kv-gutter" />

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
        {mobileMarquee && !loading && products.length > 1 && <MobileMarquee title={title} products={products} />}
        <div
          className={mobileMarquee && !loading && products.length > 1 ? 'relative hidden md:block' : 'relative'}
          role="region"
          aria-roledescription="carousel"
          aria-label={title}
        >
          <button
            type="button"
            aria-label="Previous products"
            onClick={() => scrollByPage(-1)}
            disabled={!canPrev}
            className="kv-arrow left-2 top-[calc(50%-48px)] -translate-y-1/2"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next products"
            onClick={() => scrollByPage(1)}
            disabled={!canNext}
            className="kv-arrow right-2 top-[calc(50%-48px)] -translate-y-1/2"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </button>

          <ul
            ref={track}
            onScroll={update}
            className="kv-rail flex gap-2 overflow-x-auto px-2 pb-1 [scroll-padding-inline:8px] md:gap-4 md:px-[clamp(16px,3vw,48px)] md:!pl-0 md:[scroll-padding-inline-end:clamp(16px,3vw,48px)]"
          >
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <li key={i} className={ITEM}>
                    <ProductSkeletonCard />
                  </li>
                ))
              : products.map((product) => (
                  <li key={product.id} className={ITEM}>
                    <ProductCard product={product} variant="arrival" />
                  </li>
                ))}
          </ul>

          {!loading && pages > 1 && (
            <div className="kv-dots" role="group" aria-label={`${title} pages`}>
              {Array.from({ length: pages }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className="kv-dot"
                  aria-label={`Show page ${i + 1} of ${pages}`}
                  aria-current={i === page}
                  onClick={() => scrollToPage(i)}
                />
              ))}
            </div>
          )}
        </div>
        </>
      )}
    </section>
  );
}
