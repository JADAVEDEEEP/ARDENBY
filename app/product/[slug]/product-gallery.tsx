'use client';

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { cdnImage } from '@/lib/cdn-image';
import { hasHeadroom } from '@/lib/photo-headroom';

type ProductGalleryProps = {
  images: string[];
  name: string;
  /** Short factual tags (fit, fabric, print) shown as pills on the first photos. Only real product data. */
  labels?: string[];
  onOpenFullscreen: (index: number) => void;
};

const PILL =
  'pointer-events-none absolute z-10 rounded-[2px] bg-ds-ink px-[10px] py-[5px] text-[13px] font-semibold uppercase leading-none tracking-[0.08em] text-white';
const ROUND = 'rounded-[2px]';

/**
 * Product gallery.
 * Desktop: 2-column grid of 4:5 photos (16px radius, lazy loaded). Click opens the lightbox.
 * Mobile: native scroll-snap carousel with dots and arrows.
 * Photos are never cropped differently from the 4:5 frame and are never replaced.
 */
export function ProductGallery({ images, name, labels = [], onOpenFullscreen }: ProductGalleryProps) {
  const [active, setActive] = useState(0);
  const swiperRef = useRef<HTMLDivElement | null>(null);
  const count = images.length;

  const handleScroll = () => {
    const el = swiperRef.current;
    if (!el || !el.clientWidth) return;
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
      <div className={`flex aspect-[4/5] items-center justify-center bg-[#E5E5E5] text-[14px] text-[#6B6B6B] ${ROUND}`}>
        No image available
      </div>
    );
  }

  const overlayBtn =
    'flex items-center justify-center rounded-full bg-white/95 text-[#0A0A0A] shadow-sm transition-colors duration-200 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]';

  return (
    <div className="min-w-0">
      {/* ------------------------------ DESKTOP ------------------------------ */}
      <ul className="hidden grid-cols-2 gap-4 lg:grid" aria-label={`${name} photos`}>
        {images.map((image, index) => (
          <li key={`${image}-${index}`} className="min-w-0">
            <button
              type="button"
              onClick={() => onOpenFullscreen(index)}
              aria-label={`Open photo ${index + 1} of ${count} full screen`}
              className={`group relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden bg-[#E5E5E5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] ${ROUND}`}
            >
              <img
                // Same file as the phone carousel below: both are in the page, so a different width would download it twice.
                src={cdnImage(image, 1000)}
                alt={`${name}, photo ${index + 1}`}
                width={800}
                height={1000}
                loading={index < 2 ? 'eager' : 'lazy'}
                {...(index === 0 ? { fetchpriority: 'high' } : {})}
                decoding="async"
                draggable={false}
                className="h-full w-full select-none origin-top object-cover object-top transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              {labels[index] && <span className={`${PILL} bottom-4 left-4`}>{labels[index]}</span>}
            </button>
          </li>
        ))}
      </ul>

      {/* ------------------------------- MOBILE ------------------------------ */}
      <div className="lg:hidden">
        <div className="relative isolate">
          <div
            ref={swiperRef}
            onScroll={handleScroll}
            role="group"
            aria-roledescription="carousel"
            aria-label={`${name} photos`}
            className="kv-swiper flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-[#E5E5E5]"
          >
            {images.map((image, index) => (
              <button
                key={`${image}-${index}`}
                type="button"
                aria-label={`Open photo ${index + 1} of ${count} full screen`}
                onClick={() => onOpenFullscreen(index)}
                className="relative block aspect-[4/5] w-full shrink-0 snap-center touch-manipulation"
              >
                <img
                  src={cdnImage(image, 1000)}
                  alt={`${name}, photo ${index + 1}`}
                  width={800}
                  height={1000}
                  draggable={false}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  {...(index === 0 ? { fetchpriority: 'high' } : {})}
                  decoding="async"
                  // The slide takes its height from the photo: keep the original 2:3 height for photos with added headroom.
                  className={`block h-full w-full select-none object-cover object-top ${hasHeadroom(image) ? 'aspect-[2/3]' : ''}`}
                />
                {labels[index] && <span className={`${PILL} bottom-4 left-4`}>{labels[index]}</span>}
              </button>
            ))}
          </div>

          {count > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => scrollToSlide(active - 1)}
                className={`${overlayBtn} absolute left-3 top-1/2 h-11 w-11 -translate-y-1/2`}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => scrollToSlide(active + 1)}
                className={`${overlayBtn} absolute right-3 top-1/2 h-11 w-11 -translate-y-1/2`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <button
            type="button"
            aria-label="Open photo full screen"
            onClick={() => onOpenFullscreen(active)}
            className={`${overlayBtn} absolute right-3 top-3 h-11 w-11`}
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>

        {count > 1 && (
          <div className="flex items-center justify-center gap-2 py-4" aria-hidden="true">
            {images.map((_, index) => (
              <span
                key={index}
                className={`h-[3px] w-6 transition-colors duration-200 motion-reduce:transition-none ${
                  active === index ? 'bg-ds-ink' : 'bg-ds-ink/35'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
