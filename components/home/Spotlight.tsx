'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useDrops } from '@/components/drops/use-drops';
import { dropImage, type Drop } from '@/lib/drops-api';
import type { Product } from '@/types';

/**
 * Spotlight (homepage): the Featured Drop showroom (shutter + 3D ring) with every live drop.
 * Shown to everyone (guests, customers, members). Hidden when no drop is live.
 */
const ShopTheLook = dynamic(() => import('./ShopTheLook'), { ssr: false });

/** The scene was built for a shop product; give it the drop in that shape. */
function asProduct(drop: Drop): Product {
  const sorted = [...drop.images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
  const front = dropImage(drop);
  return {
    id: drop.id,
    slug: drop.slug,
    name: drop.name,
    price: Number(drop.price),
    mrp: Number(drop.mrp),
    images: sorted.map((i) => i.image_url),
    backImage: sorted.find((i) => i.image_url !== front)?.image_url,
  } as unknown as Product;
}

export function Spotlight({ initialDrops = null }: { initialDrops?: Drop[] | null }) {
  const { state } = useDrops(true, initialDrops);
  const drops = state.status === 'ready' ? state.drops : undefined;
  const items = useMemo(
    () => (drops ?? []).filter((d) => dropImage(d)).map((d) => ({ product: asProduct(d), href: `/drops/${d.slug}`, drop: d })),
    [drops],
  );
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
      // One and a half screens early: the scene and its photos are ready before the shopper reaches it.
      { rootMargin: '0px 0px 150% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near, items.length]);

  if (!items.length) return null;

  return (
    <div ref={spot}>
      {near ? (
        <ShopTheLook items={items} eyebrow="Featured Drop" />
      ) : (
        <div aria-hidden="true" style={{ height: '1px' }} />
      )}
    </div>
  );
}
