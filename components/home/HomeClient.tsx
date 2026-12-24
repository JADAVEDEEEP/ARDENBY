'use client';

import { useMemo } from 'react';

import { CollectionGrid } from '@/components/home/CollectionGrid';
import { ExploreCategory } from '@/components/home/ExploreCategory';
import { Spotlight } from '@/components/home/Spotlight';
import { HeroCarousel } from '@/components/home/HeroCarousel';
import { MobileHome } from '@/components/home/MobileHome';
import { MembershipBanner } from '@/components/home/MembershipBanner';
import { ProductRail } from '@/components/home/ProductRail';
import { USPStrip } from '@/components/home/USPStrip';
import { useHomeProducts } from '@/hooks/use-home-products';
import type { PublicBanner } from '@/lib/banner-api';
import { isNewCollection, prioritizeNewCollection } from '@/lib/new-collection';
import type { Product } from '@/types';


type HomeClientProps = {
  /** Read on the server (app/page.tsx) so the first HTML already shows them; null = load in the browser. */
  initialBanners?: PublicBanner[] | null;
  initialProducts?: Product[] | null;
};

export function HomeClient({ initialBanners = null, initialProducts = null }: HomeClientProps) {
  const { products: feed, loading, error, retry } = useHomeProducts(initialProducts);

  // The 34 imported catalogue products lead every product section (see lib/new-collection.ts); the older
  // products stay in the list after them, so sections that look for a specific collection still find them.
  const products = useMemo(() => prioritizeNewCollection(feed), [feed]);
  // New Arrivals shows exactly the 34, read live from the API.
  const newArrivals = useMemo(() => products.filter(isNewCollection), [products]);

  return (
    <>
      <div className="kv-flat w-full overflow-x-clip bg-kv-bg">
        {/* Phones and tablets: app-style home top. Desktop keeps the hero carousel. */}
        <MobileHome products={products} loading={loading} initialBanners={initialBanners} />
        <div className="hidden lg:block">
          <HeroCarousel initialBanners={initialBanners} />
        </div>
        {/* Trust strip under the hero: desktop only. */}
        <div className="hidden lg:block">
          <USPStrip />
        </div>
        <ProductRail
          id="home-new-arrivals"
          title="New arrivals"
          products={newArrivals}
          loading={loading}
          error={error}
          onRetry={retry}
          mobileMarquee
        />
        {/* Featured Drop, members only: the scroll-to-open shutter scene with the first live drop. Nothing for guests or non-members. */}
        <Spotlight />
        <CollectionGrid products={products} />
        <ExploreCategory products={products} loading={loading} error={error} onRetry={retry} />
        <MembershipBanner />
      </div>
    </>
  );
}
