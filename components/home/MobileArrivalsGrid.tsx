'use client';

import Link from 'next/link';

import { Heart } from 'lucide-react';

import { CardPrice } from '@/components/membership/member-price-tag';
import { WishlistLoginModal } from '@/components/product/product-card';
import { useWishlistToggle } from '@/hooks/use-wishlist-toggle';
import { discountPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Product } from '@/types';

import { PRODUCT_FALLBACK_IMAGE } from './home-assets';
import { SafeImage } from './ui/SafeImage';

/** Products shown in the phone grid (2 x 2). */
const COUNT = 4;

function ArrivalTile({ product }: { product: Product }) {
  const { isWishlisted, toggle, loginModalOpen, closeLoginModal } = useWishlistToggle(product);
  const price = Number(product.price) || 0;
  const mrp = Number(product.mrp) || 0;
  const discount = mrp > price && price > 0 ? discountPercent(mrp, price) : 0;

  return (
    <>
      <article className="relative flex h-full min-w-0 flex-col">
        <Link href={`/product/${product.slug}`} className="block">
          {/* 4:5, anchored to the top so the crop only ever takes from the bottom, never the head. */}
          <div className="relative aspect-[4/5] overflow-hidden bg-kv-img">
            <SafeImage
              src={product.images?.[0] || PRODUCT_FALLBACK_IMAGE}
              fallback={PRODUCT_FALLBACK_IMAGE}
              alt=""
              fill
              sizes="50vw"
              draggable={false}
              className="object-cover object-top"
            />
          </div>
          <h3 className="kv-card-title kv-na-name mt-2.5 line-clamp-1 text-kv-ink">{product.name}</h3>
        </Link>
        <CardPrice
          productId={product.id}
          price={price}
          mrp={mrp}
          discount={discount}
          priceClassName="text-[14px]"
          className="mt-1 flex-wrap gap-x-1.5"
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          className="absolute right-0 top-0 z-10 flex h-11 w-11 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-kv-ink"
        >
          <Heart
            className={cn('h-5 w-5', isWishlisted ? 'kv-heart-pop fill-kv-gold text-kv-gold' : 'text-kv-ink')}
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </button>
      </article>

      <WishlistLoginModal open={loginModalOpen} onClose={closeLoginModal} product={{ name: product.name, image: product.images?.[0] }} />
    </>
  );
}

/** Phones (below 768px): New Arrivals as a still 2 x 2 grid, 12px from the screen edges with 8px between photos. */
export function MobileArrivalsGrid({ title, products, loading }: { title: string; products: Product[]; loading: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-x-2 gap-y-5 px-3 md:hidden" aria-label={title} aria-busy={loading}>
      {loading
        ? Array.from({ length: COUNT }).map((_, i) => (
            <li key={i} aria-hidden="true">
              <div className="kv-skeleton aspect-[4/5]" />
              <div className="kv-skeleton mt-2.5 h-[19px] w-3/4" />
              <div className="kv-skeleton mt-1 h-6 w-1/2" />
            </li>
          ))
        : products.slice(0, COUNT).map((product) => (
            <li key={product.id} className="min-w-0">
              <ArrivalTile product={product} />
            </li>
          ))}
    </ul>
  );
}
