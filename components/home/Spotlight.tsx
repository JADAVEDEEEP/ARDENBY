'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { Product } from '@/types';

/**
 * Spotlight (homepage, right after New Arrivals).
 * This shell is tiny on purpose: the pinned scroll scene (SpotlightStage + its CSS) is a separate chunk
 * that is only downloaded once the visitor scrolls within ~60% of a screen of this spot, so the first screen
 * loads exactly as before.
 */
const SpotlightStage = dynamic(() => import('./SpotlightStage'), { ssr: false });

/** The product this section features, matched by name in the live product feed. */
const FEATURED_NAME = /dragon guardian oversized t-?shirt/i;

export function Spotlight({ products }: { products: Product[] }) {
  const product = useMemo(() => products.find((p) => FEATURED_NAME.test(p.name)), [products]);
  const spot = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = spot.current;
    if (!el || near) return;
    if (!('IntersectionObserver' in window)) {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px 60% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near, product]);

  // Product not in the feed (or feed still loading): the section simply is not there.
  if (!product) return null;

  return <div ref={spot}>{near ? <SpotlightStage product={product} /> : <div aria-hidden="true" style={{ height: '1px' }} />}</div>;
}
