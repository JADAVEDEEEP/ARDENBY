import type { ReactNode } from 'react';

import { ChevronLeft, ChevronRight } from 'lucide-react';

import imageLoader from '@/lib/image-loader';

import type { HeroBanner } from './hero-banner-assets';
import styles from './hero-banner.module.css';

/* Pieces shared by the desktop carousel (HeroCarousel) and the phone / tablet card (MobileHome). */

/** The desktop and phone heroes are both in the page and one is hidden; the hidden one gets this instead of a photo. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

type PictureProps = {
  banner: HeroBanner;
  layout: 'desktop' | 'compact';
  alt: string;
  /** The first slide: fetched first, ahead of everything else (it is the page's largest paint). */
  priority?: boolean;
  onLoad?: () => void;
  onError?: () => void;
};

export function HeroPicture({ banner, layout, alt, priority = false, onLoad, onError }: PictureProps) {
  const wide = imageLoader({ src: banner.imageUrl, width: 1920 });
  const phone = banner.mobileImageUrl ? imageLoader({ src: banner.mobileImageUrl, width: 1080 }) : wide;
  return (
    <picture>
      {layout === 'desktop' ? (
        <source media="(max-width: 1023px)" srcSet={BLANK} />
      ) : (
        <>
          <source media="(min-width: 1024px)" srcSet={BLANK} />
          <source media="(min-width: 640px)" srcSet={wide} />
        </>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- different photo per breakpoint, which next/image 13 cannot do */}
      <img
        src={layout === 'desktop' ? wide : phone}
        alt={alt}
        decoding={priority ? 'sync' : 'async'}
        {...(priority ? { fetchpriority: 'high' } : {})}
        draggable={false}
        onLoad={onLoad}
        onError={onError}
        className={styles.photo}
      />
    </picture>
  );
}

/** Badge, title (the last word is the big one), subtitle, and the button passed in as children. */
export function HeroCopy({ banner, children }: { banner: HeroBanner; children: ReactNode }) {
  const words = (banner.title ?? '').trim().split(/\s+/);
  const main = words.pop();
  return (
    <div className={styles.copy}>
      {banner.badge && <span className={styles.badge}>{banner.badge}</span>}
      <p className={styles.title}>
        {words.length > 0 && <span className={styles.lead}>{words.join(' ')} </span>}
        <span className={styles.main}>{main}</span>
      </p>
      {banner.subtitle && <p className={styles.subtitle}>{banner.subtitle}</p>}
      {children}
    </div>
  );
}

/** Bare white chevrons. */
export function HeroArrows({ onPrev, onNext }: { onPrev: () => void; onNext: () => void }) {
  return (
    <>
      <button type="button" onClick={onPrev} aria-label="Previous banner" className={`${styles.arrow} ${styles.prev}`}>
        <ChevronLeft aria-hidden="true" className="h-9 w-9" strokeWidth={2.25} />
      </button>
      <button type="button" onClick={onNext} aria-label="Next banner" className={`${styles.arrow} ${styles.next}`}>
        <ChevronRight aria-hidden="true" className="h-9 w-9" strokeWidth={2.25} />
      </button>
    </>
  );
}

type IndicatorProps = { banners: HeroBanner[]; current: number; onSelect: (index: number) => void };

/** Round dots inside the banner, bottom centre. */
export function HeroIndicators({ banners, current, onSelect }: IndicatorProps) {
  return (
    <div className={styles.indicators} role="group" aria-label="Choose banner">
      {banners.map((banner, i) => (
        <button
          key={banner.id}
          type="button"
          onClick={() => onSelect(i)}
          aria-label={`Show banner ${i + 1} of ${banners.length}: ${banner.name}`}
          aria-current={i === current ? 'true' : undefined}
          className={styles.indicator}
        >
          <span className={styles.dot} />
        </button>
      ))}
    </div>
  );
}
