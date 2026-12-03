'use client';

import { useCallback, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, ZoomIn } from 'lucide-react';

import { useFinePointer } from '@/hooks/use-fine-pointer';

type ProductStageProps = {
  images: string[];
  name: string;
  onOpenFullscreen: (index: number) => void;
};

const ZOOM_SCALE = 1.9;
const OVERLAY = 'bg-white/[0.92] text-[#0A0A0A]';

/**
 * Product gallery. The real product photography is never replaced or
 * distorted. Desktop: thumbnail rail + 4:5 stage with hover zoom, plus a row of
 * the next two images. Mobile: native scroll-snap swiper (no mouse effects).
 */
export function ProductStage({ images, name, onOpenFullscreen }: ProductStageProps) {
  const [active, setActive] = useState(0);
  const fine = useFinePointer();

  const imageRef = useRef<HTMLDivElement | null>(null);
  const swiperRef = useRef<HTMLDivElement | null>(null);

  const count = images.length;

  const go = useCallback(
    (index: number) => {
      if (count === 0) return;
      setActive(((index % count) + count) % count);
    },
    [count]
  );

  /* ---- Desktop hover zoom: direct style writes, no re-renders ---- */

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!fine || event.pointerType !== 'mouse') return;
    const image = imageRef.current;
    if (!image) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    image.style.transformOrigin = `${nx * 100}% ${ny * 100}%`;
    image.style.transform = `scale(${ZOOM_SCALE})`;
  };

  const resetZoom = () => {
    const image = imageRef.current;
    if (image) image.style.transform = '';
  };

  /* ---- Mobile swiper: scroll-snap ---- */

  const handleSwiperScroll = () => {
    const el = swiperRef.current;
    if (!el) return;
    const index = Math.round(el.scrollLeft / el.clientWidth);
    setActive((current) => (current === index ? current : index));
  };

  const scrollToSlide = (index: number) => {
    const el = swiperRef.current;
    if (!el || count === 0) return;
    const target = ((index % count) + count) % count;
    el.scrollTo({ left: target * el.clientWidth, behavior: 'smooth' });
  };

  if (count === 0) {
    return (
      <div className="flex aspect-[4/5] items-center justify-center bg-white text-[14px] text-[var(--muted)]">
        No image available
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {/* ------------------------------ DESKTOP ------------------------------ */}
      <div className="hidden lg:block">
        <div className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-4">
          <div className="flex flex-col gap-[8px]">
            {images.map((image, index) => (
              <button
                key={`${image}-${index}`}
                type="button"
                aria-label={`View image ${index + 1}`}
                aria-current={active === index}
                onClick={() => go(index)}
                className={`kv-opt aspect-[4/5] w-full overflow-hidden rounded-lg border bg-white p-[4px] ${
                  active === index
                    ? 'border-[var(--ink)]'
                    : 'border-transparent opacity-60 hover:opacity-100'
                }`}
              >
                <img loading="lazy" decoding="async" src={image} alt={`${name} ${index + 1}`} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>

          <div
            onPointerMove={handlePointerMove}
            onPointerLeave={resetZoom}
            className="relative aspect-[4/5] overflow-hidden rounded-lg bg-white"
          >
            <div ref={imageRef} className="kv-zoom-layer h-full w-full">
              <img
                key={active}
                src={images[active]}
                alt={name}
                draggable={false}
                className="kv-fade block h-full w-full select-none object-cover"
              />
            </div>

            <button
              type="button"
              aria-label="Open product image fullscreen"
              onClick={() => onOpenFullscreen(active)}
              className="absolute inset-0 z-10 cursor-zoom-in"
            />

            {count > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() => go(active - 1)}
                  className={`absolute left-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full ${OVERLAY}`}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => go(active + 1)}
                  className={`absolute right-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full ${OVERLAY}`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <button
              type="button"
              aria-label="Open product image fullscreen"
              onClick={() => onOpenFullscreen(active)}
              className={`absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full ${OVERLAY}`}
            >
              <Maximize2 className="h-[18px] w-[18px]" />
            </button>

            {count > 1 && (
              <span
                className={`pointer-events-none absolute bottom-4 left-4 z-20 rounded-full px-4 py-2 text-[12px] font-semibold tabular-nums tracking-[0.1em] ${OVERLAY}`}
              >
                {active + 1} / {count}
              </span>
            )}

            <span
              className={`pointer-events-none absolute bottom-4 right-4 z-20 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.14em] ${OVERLAY}`}
            >
              <ZoomIn className="h-3.5 w-3.5" />
              Hover to zoom
            </span>
          </div>
        </div>

      </div>

      {/* ------------------------------- MOBILE ------------------------------ */}
      <div className="lg:hidden">
        <div className="relative isolate">
          <div
            ref={swiperRef}
            onScroll={handleSwiperScroll}
            className="kv-swiper flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-white"
            aria-label={`${name} images`}
          >
            {images.map((image, index) => (
              <button
                key={`${image}-${index}`}
                type="button"
                aria-label={`Open image ${index + 1} fullscreen`}
                onClick={() => onOpenFullscreen(index)}
                className="relative block aspect-[4/5] w-full shrink-0 snap-center touch-manipulation"
              >
                <img
                  src={image}
                  alt={`${name} ${index + 1}`}
                  draggable={false}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  className="block h-full w-full select-none object-cover"
                />
              </button>
            ))}
          </div>

          {count > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => scrollToSlide(active - 1)}
                className={`absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full ${OVERLAY}`}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => scrollToSlide(active + 1)}
                className={`absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full ${OVERLAY}`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <button
            type="button"
            aria-label="Open product image fullscreen"
            onClick={() => onOpenFullscreen(active)}
            className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full ${OVERLAY}`}
          >
            <Maximize2 className="h-4 w-4" />
          </button>

        </div>

        {count > 1 && (
          <div className="flex items-center justify-center gap-2 py-4" aria-hidden="true">
            {images.map((_, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  active === index ? 'w-5 bg-[#0A0A0A]' : 'w-1.5 bg-[#0A0A0A]/35'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
