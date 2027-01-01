import type { Metadata } from 'next';
import { Suspense } from 'react';

import { getServerCategories, getServerShopProducts } from '@/lib/server-catalog';

import { ShopClient, type ApiProduct } from './shop-client';

// Cached page that already carries the product list, rebuilt in the background at most once a minute.
export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Shop All | KOVENIK',
  description: "Shop KOVENIK oversized tees, graphic prints and everyday essentials. Premium men's streetwear crafted for the bold.",
  alternates: { canonical: '/shop' },
};

export default async function ShopPage() {
  const [products, categories] = await Promise.all([
    getServerShopProducts<ApiProduct>(),
    getServerCategories<{ slug: string; name: string }>(),
  ]);

  return (
    <Suspense
      fallback={
        <div className="kvl min-h-screen bg-[var(--ivory)] px-4 py-8 lg:pl-[96px] lg:pr-12">
          <div className="kvl-skeleton h-9 w-56" />
          <div className="mt-8 grid grid-cols-2 gap-x-2 gap-y-[24px] md:grid-cols-3 lg:grid-cols-4 lg:gap-x-[24px] lg:gap-y-12">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="kvl-skeleton aspect-[4/5]" />
            ))}
          </div>
        </div>
      }
    >
      <ShopClient initialProducts={products} initialCategories={categories} />
    </Suspense>
  );
}
