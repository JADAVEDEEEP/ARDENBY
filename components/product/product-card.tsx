'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { motion } from 'framer-motion';

import Image from 'next/image';

import { Check, Heart, Star, ShoppingCart, X } from 'lucide-react';

import type { Product } from '@/types';

import { useWishlistStore } from '@/store/wishlist-store';

import { useCartStore } from '@/store/cart-store';

import { formatINR, discountPercent } from '@/lib/format';

import { cn } from '@/lib/utils';

import { toast } from 'sonner';

import { RatingLink } from '@/components/product/rating-link';
import { MemberPriceTag } from '@/components/membership/member-price-tag';

/* ------------------------------------------------------------------
   CONFIG
   - LOGIN_ROUTE / REGISTER_ROUTE: set these to your real auth routes.
   - LOW_STOCK_THRESHOLD: a variant with 1..THRESHOLD units shows
     "Only X left in stock". The quantity itself always comes from data.
------------------------------------------------------------------- */
const LOGIN_ROUTE = '/login';
const REGISTER_ROUTE = '/register';
const LOW_STOCK_THRESHOLD = 10;

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];

/* Swatch colours for display only. Unknown colours fall back to a neutral
   swatch (the colour name is still shown via title / aria-label). */
const COLOR_HEX: Record<string, string> = {
  black: '#0A0A0A',
  white: '#FFFFFF',
  beige: '#D8C3A5',
  olive: '#6B705C',
  navy: '#1a2540',
  'royal blue': '#1e40d4',
  'sky blue': '#87CEEB',
  lilac: '#C8A2C8',
  red: '#E10600',
  green: '#16a34a',
  'dark green': '#0f4d33',
  emerald: '#0e6d4c',
  grey: '#2A2A2A',
  gray: '#2A2A2A',
  brown: '#6f4e37',
  cream: '#F2E8D5',
  maroon: '#6d1f2c',
};

type VariantOf = NonNullable<Product['variants']>[number];

/* Optional extra fields a variant MAY carry. All are read defensively. */
type VariantExtras = {
  price?: number | string | null;
  image?: string | null;
  image_url?: string | null;
  images?: (string | { image_url?: string | null })[] | null;
};

interface ProductCardProps {
  product: Product;
  index?: number;
  /** Flat, editorial layout used on the homepage grids. */
  compact?: boolean;
}

/* ---------------------------- helpers ---------------------------- */

function toQty(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function getVariantImage(variant?: VariantOf): string | undefined {
  if (!variant) return undefined;
  const extra = variant as unknown as VariantExtras;
  if (extra.image_url) return extra.image_url;
  if (extra.image) return extra.image;
  const first = Array.isArray(extra.images) ? extra.images[0] : undefined;
  if (typeof first === 'string' && first) return first;
  if (first && typeof first === 'object' && first.image_url) {
    return first.image_url;
  }
  return undefined;
}

function getVariantPrice(variant: VariantOf | undefined, fallback: number) {
  if (!variant) return fallback;
  const n = Number((variant as unknown as VariantExtras).price);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function colorToHex(name: string): string {
  return COLOR_HEX[name.trim().toLowerCase()] ?? '#4b5b52';
}

/* ------------------- login-required wishlist modal ------------------- */

export function WishlistLoginModal({
  open,
  onClose,
  product,
}: {
  open: boolean;
  onClose: () => void;
  /** The piece the shopper tried to save; shown in the dialog when given. */
  product?: { name: string; image?: string };
}) {
  const [mounted, setMounted] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descId = useId();

  onCloseRef.current = onClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || !mounted) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const previousPadding = document.body.style.paddingRight;
    // Locking scroll removes the scrollbar; pad by its width so the page behind doesn't jump sideways.
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    document.body.style.overflow = 'hidden';

    const getFocusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled])'
        ) ?? []
      );

    // Start on the main action (not the close button) so Enter does the useful thing.
    (dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]') ?? getFocusable()[0])?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const items = getFocusable();
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPadding;
      previouslyFocused?.focus?.();
    };
  }, [open, mounted]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="kv-modal-backdrop fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
      // mousedown (not click) so dragging out of the box while selecting text doesn't close it.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="kv-modal-panel relative max-h-[calc(100dvh-2rem)] w-full max-w-[440px] overflow-y-auto overscroll-contain rounded-md bg-white px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-9 text-center shadow-2xl sm:rounded-md sm:px-9 sm:pb-8 sm:pt-8"
      >
        {/* Brand-red top edge */}
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[#E10600]" />

        {/* Heart badge: solid red heart in a soft ring */}
        <span className="mx-auto mb-6 flex h-[68px] w-[68px] items-center justify-center rounded-full bg-[#E10600]/10">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E10600] shadow-[0_6px_16px_rgba(229,57,53,0.35)]">
            <Heart className="h-6 w-6 fill-white text-white" aria-hidden="true" />
          </span>
        </span>

        <h2
          id={titleId}
          className="text-[28px] font-bold uppercase leading-[1.1] tracking-[0.04em] text-[#0A0A0A] sm:text-[32px]"
        >
          Save it to your wishlist
        </h2>

        <p id={descId} className="mx-auto mt-4 max-w-[330px] text-[15px] leading-relaxed text-[#2A2A2A]">
          Sign in to keep the pieces you love in one place, on any device.
        </p>

        {product && (
          <div className="mt-6 flex items-center gap-4 border border-[#E5E5E5] bg-[#F5F5F5] p-2 text-left">
            <span className="relative h-[60px] w-[48px] shrink-0 overflow-hidden bg-[#F5F5F5]">
              {product.image && (
                <Image src={product.image} alt="" fill sizes="48px" className="object-cover object-[50%_12%]" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-bold uppercase tracking-[0.14em] text-[#E10600]">You are saving</span>
              <span className="mt-1 line-clamp-2 block text-[14px] font-bold leading-snug text-[#0A0A0A]">{product.name}</span>
            </span>
          </div>
        )}

        <ul className="mt-6 space-y-2 text-left text-[14px] text-[#2A2A2A]">
          {[
            'Your wishlist follows you to any device',
            'Pick up right where you left off',
            'Saved details make checkout quicker',
          ].map((line) => (
            <li key={line} className="flex items-start gap-2">
              <span className="mt-[0px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A]">
                <Check className="h-3 w-3 text-white" strokeWidth={3} aria-hidden="true" />
              </span>
              <span className="leading-5">{line}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col gap-2">
          <button
            type="button"
            data-autofocus
            onClick={() => {
              onClose();
              window.dispatchEvent(new Event('ardenby-open-auth'));
            }}
            className="inline-flex min-h-[48px] w-full items-center justify-center bg-[#0A0A0A] px-6 text-[14px] font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#E10600] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E10600]"
          >
            Sign in or create account
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] w-full items-center justify-center text-[14px] font-semibold text-[#0A0A0A]/70 transition-colors hover:text-[#0A0A0A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E10600]"
          >
            Maybe later
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full text-[#0A0A0A]/70 transition hover:text-[#0A0A0A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E10600]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>,
    document.body
  );
}

/* ----------------------------- card ----------------------------- */

export function ProductCard({
  product,
  index = 0,
  compact = false,
}: ProductCardProps) {
  const [imgIndex, setImgIndex] = useState(0);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const wishlist = useWishlistStore();
  const addItem = useCartStore((s) => s.addItem);
  const router = useRouter();
  const [addStatus, setAddStatus] = useState<'idle' | 'adding' | 'added'>('idle');

  const isWishlisted = wishlist.has(product.id);

  const closeLoginModal = useCallback(() => setLoginModalOpen(false), []);

  /* ---------- variants (real data only) ---------- */
  const variants = useMemo<VariantOf[]>(
    () => (Array.isArray(product.variants) ? product.variants : []),
    [product.variants]
  );

  const colors = useMemo(
    () =>
      Array.from(
        new Set(
          variants
            .map((v) => v.color as string | undefined)
            .filter((c): c is string => Boolean(c))
        )
      ),
    [variants]
  );

  const sizes = useMemo(() => {
    const list = Array.from(
      new Set(
        variants
          .map((v) => v.size as string | undefined)
          .filter((s): s is string => Boolean(s))
      )
    );
    return list.sort((a, b) => {
      const ai = SIZE_ORDER.indexOf(a);
      const bi = SIZE_ORDER.indexOf(b);
      if (ai === -1 && bi === -1) return 0;
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
  }, [variants]);

  const initialVariant =
    variants.find((v) => toQty(v.inventory) > 0) ?? variants[0];

  const [selectedColor, setSelectedColor] = useState<string | null>(
    (initialVariant?.color as string | undefined) ?? null
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(
    (initialVariant?.size as string | undefined) ?? null
  );

  const selectedVariant = variants.find(
    (v) =>
      ((v.color as string | undefined) ?? null) === selectedColor &&
      ((v.size as string | undefined) ?? null) === selectedSize
  );

  const isColorAvailable = (color: string) =>
    variants.some((v) => v.color === color && toQty(v.inventory) > 0);

  const isSizeAvailable = (size: string) =>
    variants.some(
      (v) =>
        v.size === size &&
        (colors.length === 0 || v.color === selectedColor) &&
        toQty(v.inventory) > 0
    );

  const handleSelectColor = (color: string) => {
    if (!isColorAvailable(color)) return;

    const forColor = variants.filter((v) => v.color === color);
    const keepSize = forColor.find(
      (v) => v.size === selectedSize && toQty(v.inventory) > 0
    );
    const nextVariant =
      keepSize ?? forColor.find((v) => toQty(v.inventory) > 0) ?? forColor[0];

    setSelectedColor(color);
    setSelectedSize((nextVariant?.size as string | undefined) ?? null);
  };

  const handleSelectSize = (size: string) => {
    if (!isSizeAvailable(size)) return;
    setSelectedSize(size);
  };

  /* ---------- stock ---------- */
  const hasVariants = variants.length > 0;

  const qty = hasVariants
    ? toQty(selectedVariant?.inventory)
    : toQty((product as unknown as { inventory?: unknown }).inventory);

  const productInStock = hasVariants
    ? variants.some((v) => toQty(v.inventory) > 0)
    : qty > 0;

  const stockState: 'out' | 'low' | 'in' =
    !productInStock || qty <= 0
      ? 'out'
      : qty <= LOW_STOCK_THRESHOLD
        ? 'low'
        : 'in';

  const canAddToCart = Boolean(selectedVariant?.id) && qty > 0;

  /* ---------- pricing ---------- */
  const price = getVariantPrice(selectedVariant, product.price);
  const discountPct = discountPercent(product.mrp, price);
  const hasDiscount = discountPct > 0;

  /* ---------- images ---------- */
  const images: string[] = Array.isArray(product.images)
    ? product.images
    : [];
  const variantImage = getVariantImage(selectedVariant);
  const imageSrc =
    imgIndex === 0
      ? variantImage || images[0]
      : images[imgIndex] || variantImage || images[0];

  /* ---------- one primary badge ---------- */
  const productFlags = product as unknown as { newArrival?: boolean };
  const primaryBadge = product.limitedEdition
    ? { label: 'Limited', tone: 'gold' as const }
    : product.bestSeller
      ? { label: 'Bestseller', tone: 'gold' as const }
      : productFlags.newArrival
        ? { label: 'New', tone: 'emerald' as const }
        : null;

  
  /* ---------- handlers ---------- */
  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('ardenby_token')
        : null;

    // User is not logged in -> premium login-required modal
    if (!token) {
      setLoginModalOpen(true);
      return;
    }

    // User is logged in -> toggle wishlist (unchanged behaviour)
    wishlist.toggle({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0],
      price: product.price,
      mrp: product.mrp,
    });

    toast.success(
      isWishlisted
        ? 'Removed from your favourites'
        : 'Added to your favourites ❤️',
      {
        duration: 2500,
      }
    );
  };

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (addStatus !== 'idle') return;

    if (!selectedVariant?.id || qty <= 0) {
      toast.error('This option is currently unavailable.', {
        duration: 2500,
      });
      return;
    }

    setAddStatus('adding');
    const added = await addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      slug: product.slug,
      name: product.name,
      image: variantImage || product.images[0],
      size: selectedVariant.size,
      color: selectedVariant.color,
      price,
      mrp: product.mrp,
    });

    if (!added) {
      setAddStatus('idle');
      return;
    }

    setAddStatus('added');
    router.push('/cart');
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{
          duration: 0.45,
          delay: (index % 4) * 0.04,
          ease: [0.16, 1, 0.3, 1],
        }}
        onMouseEnter={() => setImgIndex(1)}
        onMouseLeave={() => setImgIndex(0)}
        className={cn(
          'group relative flex w-full min-w-0 flex-col',
          compact
            ? 'h-auto rounded-2xl'
            : 'h-full overflow-hidden rounded-md border border-[#1B7A43] bg-gradient-to-b from-[#F5F5F5] to-[#FFFFFF]  transition-[border-color,box-shadow] duration-200 hover:border-[#1B7A43] '
        )}
      >
        {/* Image + overlays (wishlist is a sibling of the link, not nested) */}
        <div className="relative">
          <Link
            href={`/product/${product.slug}`}
            aria-label={product.name}
            className="block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1B7A43]"
          >
            <div
              className={cn(
                'relative w-full overflow-hidden bg-[#F5F5F5]',
                compact ? 'aspect-[4/5] rounded-2xl' : 'aspect-[10/9]'
              )}
            >
              {imageSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageSrc}
                  alt={product.name}
                  className={cn(
                    'h-full w-full object-cover object-center transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]',
                    stockState === 'out' && 'opacity-60 grayscale-[30%]'
                  )}
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-[#F5F5F5] to-[#F5F5F5]" />
              )}
            </div>
          </Link>

          {/* Single primary badge */}
          {compact && hasDiscount ? (
            <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-[#F5F5F5]/75 px-2 py-1 text-[13px] font-semibold uppercase leading-none tracking-wider text-[#0A0A0A] backdrop-blur-sm">
              {discountPct}% off
            </span>
          ) : primaryBadge && (
            <span
              className={cn(
                'pointer-events-none absolute left-1.5 top-1.5 z-10 max-w-[calc(100%-3rem)] truncate rounded-md px-2 py-1 text-[13px] font-bold uppercase leading-none tracking-wider',
                primaryBadge.tone === 'gold'
                  ? 'bg-[#E10600] text-[#FFFFFF]'
                  : 'border border-[#1B7A43] bg-[#1B7A43] text-[#FFFFFF]'
              )}
            >
              {primaryBadge.label}
            </span>
          )}

          {/* Wishlist */}
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={
              isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'
            }
            aria-pressed={isWishlisted}
            className="absolute right-1.5 top-1.5 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-[#0A0A0A]/10 bg-[#FFFFFF]/70 backdrop-blur-md transition-all duration-300 hover:scale-105 hover:border-[#E10600]/70 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E10600]"
          >
            <Heart
              className={cn(
                'h-4 w-4 transition-all duration-300',
                isWishlisted
                  ? 'fill-rose-500 text-rose-500'
                  : 'text-[#0A0A0A]'
              )}
            />
          </button>
        </div>

        {/* Product information */}
        <div
          className={cn(
            'flex flex-1 flex-col',
            compact ? 'gap-1 px-1 pb-1 pt-4' : 'gap-2 p-2'
          )}
        >
          {/* Name */}
          <Link
            href={`/product/${product.slug}`}
            className="block focus:outline-none focus-visible:underline"
          >
            <h3
              title={product.name}
              className={cn(
                'line-clamp-1 text-[14px] font-medium leading-snug tracking-tight text-[#0A0A0A] transition-colors group-hover:text-[#1B7A43] sm:text-[15px]',
                compact &&
                  'font-semibold uppercase tracking-[0.02em] group-hover:text-[#E10600]'
              )}
            >
              {product.name}
            </h3>
          </Link>

          {/* Price + cart button */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[16px] font-semibold leading-none tracking-tight text-[#0A0A0A] sm:text-[17px]">
                {formatINR(price)}
              </span>

              {hasDiscount && (
                <>
                  <span className="text-[13px] leading-none text-[#2A2A2A] line-through">
                    {formatINR(product.mrp)}
                  </span>
                  {!compact && (
                    <span className="rounded-md border border-[#1B7A43]/50 bg-[#1B7A43]/10 px-2 py-1 text-[13px] font-bold uppercase leading-none tracking-wide text-[#1B7A43]">
                      {discountPct}% off
                    </span>
                  )}
                </>
              )}
            </div>

          </div>
          <MemberPriceTag productId={product.id} price={price} />

          {/* Rating (live review data only) */}
          {!compact && (
            <RatingLink slug={product.slug} rating={product.rating} reviewCount={product.reviewCount} />
          )}

          {/* Colour swatches (real variant colours only) */}
          {colors.length > 0 && (
            <div
              role="group"
              aria-label="Colour"
              className="-mx-1 flex flex-wrap items-center"
            >
              {colors.map((color) => {
                const available = isColorAvailable(color);
                const active = selectedColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSelectColor(color);
                    }}
                    disabled={!available}
                    title={available ? color : `${color} (sold out)`}
                    aria-label={available ? color : `${color}, sold out`}
                    aria-pressed={active}
                    className="flex h-6 w-6 items-center justify-center disabled:cursor-not-allowed"
                  >
                    <span
                      className={cn(
                        'relative block h-4 w-4 overflow-hidden rounded-full border border-[#0A0A0A]/25 transition-all',
                        active &&
                          'ring-2 ring-[#1B7A43] ring-offset-1 ring-offset-[#0a1812]',
                        !available && 'opacity-40'
                      )}
                      style={{ backgroundColor: colorToHex(color) }}
                    >
                      {!available && (
                        <span className="absolute left-1/2 top-1/2 h-px w-5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#0A0A0A]/80" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Sizes (real variant sizes only) + cart button */}
          <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-2 pt-1">
          {sizes.length > 0 ? (
            <div
              role="group"
              aria-label="Size"
              className="flex flex-wrap gap-1"
            >
              {sizes.map((size) => {
                const available = isSizeAvailable(size);
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSelectSize(size);
                    }}
                    disabled={!available}
                    aria-pressed={active}
                    aria-label={available ? `Size ${size}` : `Size ${size}, sold out`}
                    className={cn(
                      'h-7 min-w-[30px] rounded-md border px-2 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed',
                      active
                        ? 'border-[#1B7A43] bg-[#1B7A43]/15 text-[#0A0A0A]'
                        : 'border-[#E5E5E5] text-[#2A2A2A] hover:border-[#1B7A43]',
                      !available &&
                        'border-[#E5E5E5] text-[#2A2A2A] line-through hover:border-[#E5E5E5]'
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          ) : (
            <span />
          )}
          {stockState === 'out' ? (
              <button
                type="button"
                disabled
                aria-label="Out of stock"
                title="Out of stock"
                className="flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-md border border-[#E5E5E5] bg-[#F5F5F5] text-[#2A2A2A]"
              >
                <ShoppingCart className="h-4 w-4" />
              </button>
            ) : canAddToCart ? (
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={addStatus !== 'idle'}
                aria-busy={addStatus === 'adding'}
                aria-label={addStatus === 'added' ? 'Added to cart' : 'Add to cart'}
                title={addStatus === 'added' ? 'Added' : 'Add to cart'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E10600] bg-[#F5F5F5] text-[#E10600] transition hover:bg-[#E10600]/15 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E10600]"
              >
                <ShoppingCart className="h-4 w-4" />
              </button>
            ) : (
              /* In stock but no purchasable variant id (e.g. no variants):
                 send the shopper to the product page instead of failing. */
              <Link
                href={`/product/${product.slug}`}
                aria-label="View details"
                title="View details"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E10600]/70 text-[#E10600] transition hover:bg-[#E10600]/10"
              >
                <ShoppingCart className="h-4 w-4" />
              </Link>
            )}
          </div>

          {/* Stock status (only when it needs attention) */}
          {stockState !== 'in' && (
            <p
              className={cn(
                'flex items-center gap-2 text-[13px] font-medium leading-tight',
                stockState === 'out' && 'text-[#E10600]',
                stockState === 'low' && 'text-[#E10600]'
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'h-1.5 w-1.5 shrink-0 rounded-full',
                  stockState === 'out' && 'bg-[#E10600]',
                  stockState === 'low' && 'bg-[#E10600]'
                )}
              />
              <span>
                {stockState === 'out' ? 'Out of Stock' : `Only ${qty} left in stock`}
              </span>
            </p>
          )}
        </div>
      </motion.div>

      <WishlistLoginModal open={loginModalOpen} onClose={closeLoginModal} product={{ name: product.name, image: product.images?.[0] }} />
    </>
  );
}