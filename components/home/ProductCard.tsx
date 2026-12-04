'use client';

import { memo } from 'react';

import Link from 'next/link';

import { Heart } from 'lucide-react';

import { WishlistLoginModal } from '@/components/product/product-card';
import { RatingLink } from '@/components/product/rating-link';
import { MemberPriceTag } from '@/components/membership/member-price-tag';
import { useWishlistToggle } from '@/hooks/use-wishlist-toggle';
import { discountPercent, formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Product } from '@/types';

import { PRODUCT_FALLBACK_IMAGE } from './home-assets';
import { SafeImage } from './ui/SafeImage';

interface ProductCardProps {
  product: Product;
  /** `arrival`: fit label + ribbon. `grid`: gold % OFF badge + best price. `catalog`: label on the photo, name with a hairline, price + member pill. */
  variant?: 'arrival' | 'grid' | 'catalog';
  priority?: boolean;
  className?: string;
  /** Extra classes for the arrival variant's text block (e.g. side padding). */
  textClassName?: string;
}

/** Fit tag shown on every card. */
const FIT_LABEL: Record<string, string> = {
  Oversized: 'Oversized fit',
  Regular: 'Regular fit',
  Relaxed: 'Relaxed fit',
};

/** Photo badges: only the ones that apply to this product (max two), never an empty or always-on tag. */
function badgesFor(product: Product, onSale: boolean): { label: string; sale?: boolean }[] {
  const list: { label: string; sale?: boolean }[] = [];
  if (onSale) list.push({ label: 'Sale', sale: true });
  if (product.newArrival) list.push({ label: 'New' });
  if (product.bestSeller) list.push({ label: 'Best seller' });
  if (product.limitedEdition) list.push({ label: 'Limited drop' });
  return list.slice(0, 2);
}

export const ProductCard = memo(function ProductCard({ product, variant = 'grid', priority = false, className, textClassName }: ProductCardProps) {
  const catalog = variant === 'catalog';
  const arrival = variant === 'arrival' || catalog; // shares the arrival photo treatment (crop, heart circle)
  const { isWishlisted, toggle, loginModalOpen, closeLoginModal } = useWishlistToggle(product);

  const image = product.images?.[0] || PRODUCT_FALLBACK_IMAGE;
  const hoverImage = product.images?.[1];
  const price = Number(product.price) || 0;
  const mrp = Number(product.mrp) || 0;
  const onSale = mrp > price && price > 0;
  const discount = onSale ? discountPercent(mrp, price) : 0;
  const fit = FIT_LABEL[product.fit];
  const badges = badgesFor(product, onSale);
  const meta = [product.categoryLabel, fit].filter(Boolean).join(' · ');

  return (
    <>
      <article className={cn('group relative flex h-full min-w-0 flex-col transition-transform duration-200 ease-out motion-reduce:transition-none md:hover:-translate-y-0.5', className)}>
        <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-kv-img transition-shadow duration-200 ease-out group-hover:shadow-[0_12px_28px_rgba(10,10,10,0.14)] motion-reduce:transition-none">
          <Link href={`/product/${product.slug}`} aria-label={product.name} className="absolute inset-0 block">
            <SafeImage
              src={image}
              fallback={PRODUCT_FALLBACK_IMAGE}
              alt={product.name}
              fill
              sizes="(min-width: 1600px) 20vw, (min-width: 768px) 25vw, 160px"
              priority={priority}
              draggable={false}
              className={cn(
                arrival ? 'object-cover object-[50%_12%]' : 'object-cover object-top',
                'transition duration-500 ease-out motion-reduce:transition-none',
                hoverImage ? 'md:group-hover:opacity-0' : 'md:group-hover:scale-[1.04]'
              )}
            />
            {hoverImage && (
              <SafeImage
                src={hoverImage}
                fallback={image}
                alt=""
                fill
                sizes="(min-width: 1600px) 20vw, 25vw"
                draggable={false}
                className={cn(
                  'hidden object-cover opacity-0 transition duration-500 ease-out motion-reduce:transition-none md:block md:group-hover:opacity-100',
                  arrival ? 'object-[50%_12%]' : 'object-top'
                )}
              />
            )}
          </Link>

          <button
            type="button"
            onClick={toggle}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            aria-pressed={isWishlisted}
            className="group/wish absolute right-0 top-0 z-10 flex h-12 w-12 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-kv-ink"
          >
            <span className={cn('flex items-center justify-center', arrival && 'h-9 w-9 rounded-full bg-white/75')}>
              <Heart
                className={cn('h-6 w-6 transition duration-200 group-hover/wish:scale-110 group-active/wish:scale-90 motion-reduce:transition-none', isWishlisted ? 'kv-heart-pop fill-kv-gold text-kv-gold' : 'text-kv-ink')}
                strokeWidth={1.8}
              />
            </span>
          </button>

          {badges.length > 0 && (
            <ul className="pointer-events-none absolute left-2 top-2 z-[5] flex max-w-[calc(100%-64px)] flex-wrap gap-1">
              {badges.map((b) => (
                <li
                  key={b.label}
                  className={cn(
                    'rounded-full px-2 py-1 text-[13px] font-semibold leading-none text-white',
                    b.sale ? 'bg-[#E10600]' : 'bg-[#0A0A0A]'
                  )}
                >
                  {b.label}
                </li>
              ))}
            </ul>
          )}
        </div>

        {catalog ? (
          <div className={cn('flex flex-1 flex-col pt-4', textClassName)}>
            {/* Border + padding live on the link: padding on a line-clamped element lets the clipped 2nd line show through. */}
            <Link href={`/product/${product.slug}`} className="block border-b border-kv-line pb-2 transition-colors hover:text-kv-gold-text">
              <h3 title={product.name} className="kv-card-title line-clamp-1 text-[14px] font-bold leading-[1.35] text-kv-ink md:text-[15px]">
                {product.name}
              </h3>
            </Link>
            {meta && (
              <p className="mt-2 line-clamp-1 text-[13px] leading-5 text-kv-sub md:text-[14px]">{meta}</p>
            )}
            {/* Regular price always shown as-is; the member price is an extra offer, never a strike-through of what a shopper pays today. */}
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span className="whitespace-nowrap text-[16px] font-bold leading-6 text-kv-ink md:text-[17px]">{formatINR(price)}</span>
              {onSale && (
                <>
                  <span className="whitespace-nowrap text-[13px] leading-6 text-kv-sub line-through">{formatINR(mrp)}</span>
                  <span className="whitespace-nowrap text-[13px] font-bold uppercase leading-6 text-kv-gold-text">{discount}% off</span>
                </>
              )}
            </div>
            <MemberPriceTag productId={product.id} price={price} pill />
          </div>
        ) : arrival ? (
          <div className={cn('flex flex-1 flex-col pt-4', textClassName)}>
            <Link href={`/product/${product.slug}`} className="block border-b border-kv-line pb-2 transition-colors hover:text-kv-gold-text">
              <h3 title={product.name} className="kv-card-title line-clamp-1 text-[15px] font-bold leading-[1.35] text-kv-ink md:text-[16px]">
                {product.name}
              </h3>
            </Link>
            {meta && (
              <p className="mt-2 line-clamp-1 text-[13px] leading-5 text-kv-sub md:text-[14px]">{meta}</p>
            )}
            <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span className="whitespace-nowrap text-[16px] font-bold leading-6 text-kv-ink md:text-[17px]">{formatINR(price)}</span>
              {onSale && (
                <>
                  <span className="whitespace-nowrap text-[13px] leading-6 text-kv-sub line-through">{formatINR(mrp)}</span>
                  <span className="whitespace-nowrap text-[13px] font-bold uppercase leading-6 text-kv-gold-text">{discount}% off</span>
                </>
              )}
            </div>
            <MemberPriceTag productId={product.id} price={price} />
          </div>
        ) : (
        <div className="flex flex-1 flex-col pt-4">
          <p className="mb-1 text-[13px] font-bold uppercase tracking-[0.24em] text-kv-gold-text">Kovenik</p>
          <Link href={`/product/${product.slug}`} className="block transition-colors hover:text-kv-gold-text">
            <h3 title={product.name} className="kv-card-title line-clamp-2 text-[14px] font-semibold leading-[1.35] text-kv-ink md:text-[16px]">
              {product.name}
            </h3>
          </Link>
          {meta && (
            <p className="mt-1 line-clamp-1 text-[13px] leading-5 text-kv-sub md:text-[14px]">{meta}</p>
          )}

          <RatingLink slug={product.slug} rating={product.rating} reviewCount={product.reviewCount} className="mt-1" />

          {/* Pricing is pinned to the bottom so rows line up whatever the title length. */}
          <div className="mt-auto pt-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="whitespace-nowrap text-[16px] font-bold leading-6 text-kv-ink md:text-[18px]">{formatINR(price)}</span>
              {onSale && (
                <>
                  <span className="whitespace-nowrap text-[13px] leading-6 text-kv-sub line-through md:text-[14px]">{formatINR(mrp)}</span>
                  <span className="whitespace-nowrap text-[13px] font-bold uppercase leading-6 text-kv-gold-text md:text-[14px]">
                    {discount}% off
                  </span>
                </>
              )}
            </div>
            <MemberPriceTag productId={product.id} price={price} />
          </div>
        </div>
        )}
      </article>

      <WishlistLoginModal open={loginModalOpen} onClose={closeLoginModal} product={{ name: product.name, image: product.images?.[0] }} />
    </>
  );
});
