'use client';

import { KovenikWordmark } from '@/components/layout/kovenik-wordmark';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  MessageCircle,
  Heart,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { catalogUrl } from '@/lib/api-url';
import { formatINR, discountPercent } from '@/lib/format';
import { CouponOfferLine, MemberPriceTag, PdpPriceBlock } from '@/components/membership/member-price-tag';
import { useWishlistStore } from '@/store/wishlist-store';
import { useCartStore } from '@/store/cart-store';
import { useHeaderHeight } from '@/components/shop/use-header-height';
import { ProductGallery } from './product-gallery';
import { ProductReviews } from '@/components/product/product-reviews';
import { DeliveryAndTrust } from '@/components/product/delivery-check';
import { SizeGuideModal } from '@/components/product/size-guide-modal';
import { RETURN_WINDOW_DAYS } from '@/lib/policy-facts';
import { cdnImage } from '@/lib/cdn-image';
import { fetchDrop, fetchDrops, isNoAccess } from '@/lib/drops-api';
import NotFound from '@/app/not-found';

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

type Variant = {
  id?: string;
  product_id?: string;
  size?: string;
  color?: string;
  inventory?: number | string | null;
  sku?: string;
};

type ProductData = {
  id: string;
  slug: string;
  name: string;
  category?: string;
  category_slug?: string;
  categoryLabel?: string;
  category_label?: string;
  sku?: string;
  fit?: string;
  fabric?: string;
  coverage?: string;
  price?: number;
  mrp?: number;
  bestPrice?: number;
  best_price?: number;
  rating?: number;
  reviewCount?: number;
  review_count?: number;
  description?: string;
  fabricDetails?: string;
  fabric_details?: string;
  washCare?: string;
  wash_care?: string;
  bestSeller?: boolean;
  best_seller?: boolean;
  newArrival?: boolean;
  new_arrival?: boolean;
  trending?: boolean;
  limitedEdition?: boolean;
  limited_edition?: boolean;
  inventory?: number;
  images?: string[];
  variants?: Variant[];
  sizes?: string[];
  colors?: string[];
};

type StockState =
  | 'none' // product has no variants at all - nothing to verify, nothing to block
  | 'select' // size and/or color not chosen yet
  | 'unavailable' // chosen size/color combination has no matching variant
  | 'unknown' // matching variant found but its inventory is missing/invalid
  | 'out'
  | 'low'
  | 'in';

type Notice = {
  title: string;
  body?: string;
  action?: { label: string; href: string };
  tone: 'success' | 'error';
  icon: 'heart' | 'bag';
};

type TabKey = 'details' | 'description' | 'size' | 'returns';

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];
const sizeRank = (size: string) => {
  const index = SIZE_ORDER.indexOf(size.trim().toUpperCase());
  return index === -1 ? SIZE_ORDER.length : index;
};

// Strip stray quotes/whitespace that sometimes wrap the stored description.
const cleanDescription = (value: string) =>
  value
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'‘’\s]+/, '')
    .replace(/["'‘’\s]+$/, '')
    .trim();

async function fetchProductBySlug(slug: string): Promise<ProductData | null> {
  const response = await fetch(catalogUrl(`/api/products/${encodeURIComponent(slug)}`), { cache: 'no-store' });
  if (!response.ok) return null;
  const data = await response.json();
  const backendProduct = data?.product ?? data?.data ?? data;
  return backendProduct && typeof backendProduct === 'object' && backendProduct.slug
    ? normalizeProduct(backendProduct)
    : null;
}

const LOW_STOCK_THRESHOLD = 5;

// Shown in Product details only when set (no placeholder contacts).
const SUPPORT_EMAIL = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '').trim();
const SUPPORT_PHONE = (process.env.NEXT_PUBLIC_SUPPORT_PHONE || '').trim();

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

type Raw = Record<string, unknown>;

const asRecord = (value: unknown): Raw =>
  value && typeof value === 'object' ? (value as Raw) : {};

const toNumber = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : value == null ? fallback : String(value);

const pickImages = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
        .map((image) => (typeof image === 'string' ? image : asRecord(image).image_url))
        .filter((url): url is string => typeof url === 'string' && url.length > 0)
    : [];

const uniqueStrings = (values: (string | undefined)[]): string[] =>
  Array.from(new Set(values.filter((v): v is string => Boolean(v))));

const normalizeText = (value: unknown) => String(value ?? '').trim().toLowerCase();

// Returns a non-negative whole number, or null when the value is missing/invalid.
const parseInventory = (raw: unknown): number | null => {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string' && raw.trim() === '') return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.floor(parsed);
};

// Only returns a colour when the browser can actually paint the name.
const swatchColor = (name: string): string | null => {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return null;
  const compact = name.replace(/\s+/g, '').toLowerCase();
  return CSS.supports('color', compact) ? compact : null;
};

function normalizeProduct(input: unknown): ProductData {
  const raw = asRecord(input);
  const variants: Variant[] = Array.isArray(raw.variants) ? (raw.variants as Variant[]) : [];

  const rawSizes = Array.isArray(raw.sizes) ? (raw.sizes as string[]) : [];
  const rawColors = Array.isArray(raw.colors) ? (raw.colors as string[]) : [];

  const category = toText(raw.category ?? raw.category_slug);

  return {
    ...raw,
    id: toText(raw.id),
    slug: toText(raw.slug),
    name: toText(raw.name),
    category,
    category_slug: toText(raw.category_slug ?? raw.category),
    categoryLabel: toText(raw.categoryLabel ?? raw.category_label ?? raw.category),
    category_label: toText(raw.category_label ?? raw.categoryLabel ?? raw.category),
    fit: toText(raw.fit),
    fabric: toText(raw.fabric),
    coverage: toText(raw.coverage),
    price: toNumber(raw.price),
    mrp: raw.mrp == null ? undefined : toNumber(raw.mrp),
    bestPrice: toNumber(raw.bestPrice ?? raw.best_price),
    best_price: toNumber(raw.best_price ?? raw.bestPrice),
    rating: toNumber(raw.rating),
    reviewCount: toNumber(raw.reviewCount ?? raw.review_count),
    review_count: toNumber(raw.review_count ?? raw.reviewCount),
    description: cleanDescription(toText(raw.description)),
    fabricDetails: toText(raw.fabricDetails ?? raw.fabric_details),
    washCare: toText(raw.washCare ?? raw.wash_care),
    bestSeller: Boolean(raw.bestSeller ?? raw.best_seller),
    newArrival: Boolean(raw.newArrival ?? raw.new_arrival),
    trending: Boolean(raw.trending),
    limitedEdition: Boolean(raw.limitedEdition ?? raw.limited_edition),
    inventory: toNumber(raw.inventory),
    images: pickImages(raw.images),
    variants,
    sizes: (rawSizes.length ? rawSizes : uniqueStrings(variants.map((v) => v.size))).slice().sort((a, b) => sizeRank(a) - sizeRank(b)),
    colors: rawColors.length ? rawColors : uniqueStrings(variants.map((v) => v.color)),
  } as ProductData;
}

/* -------------------------------------------------------------------------- */
/* Shared class strings                                                       */
/* -------------------------------------------------------------------------- */

const FADE_CSS = `
body:has([data-kovenik-product]){background:#FFFFFF}

[data-kovenik-product]{--ivory:#FFFFFF;--ivory-2:#E5E5E5;--ink:#0A0A0A;--charcoal:#0A0A0A;--gold:var(--ds-signal);
  --line:#E5E5E5;--line-2:#E5E5E5;--muted:#6B6B6B;--soft:#6B6B6B;--ok:#3E7B4F}
[data-kovenik-product] *:focus-visible{outline:2px solid var(--ink);outline-offset:2px}

.kv-swiper{scrollbar-width:none;-webkit-overflow-scrolling:touch}
.kv-swiper::-webkit-scrollbar{display:none}
.kv-opt{transition:border-color .2s,background .2s,color .2s,opacity .2s,box-shadow .2s}

@media (prefers-reduced-motion:reduce){
  .kv-opt{transition:none}
}
`;


/**
 * The product page. `drop` = a Featured Drop: data comes from /api/drops (live drops only),
 * "You may also like" shows the other live drops, and links stay under /drops.
 * `initialProduct` = the product as read on the server: shown in the first HTML, then quietly refreshed
 * (price, stock). Null = the browser loads it, with a skeleton meanwhile.
 */
export function ProductView({ drop = false, initialProduct = null }: { drop?: boolean; initialProduct?: unknown }) {
  const params = useParams<{ slug?: string }>();
  const slug = params?.slug ?? '';

  // Publishes the site header's height as --header-h (used by the sticky panel).
  useHeaderHeight();

  const [product, setProduct] = useState<ProductData | null>(() => (initialProduct ? normalizeProduct(initialProduct) : null));
  const [related, setRelated] = useState<ProductData[]>([]);
  const [loading, setLoading] = useState(!initialProduct);
  // False in the server HTML and the first browser render, which must match each other.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [noAccess, setNoAccess] = useState(false);
  const pageHref = (itemSlug: string) => (drop ? `/drops/${itemSlug}` : `/product/${itemSlug}`);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<TabKey | null>('details');
  const [footerInView, setFooterInView] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [stickyTop, setStickyTop] = useState('calc(var(--header-h, 96px) + 24px)');
  const addCartItem = useCartStore((state) => state.addItem);
  const [needSelection, setNeedSelection] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(0);
    const [wishlistBusy, setWishlistBusy] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [skuCopied, setSkuCopied] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const wishlistToggle = useWishlistStore((state) => state.toggle);
  const wishlistSync = useWishlistStore((state) => state.syncFromApi);
  const wishlistHas = useWishlistStore((state) => state.has);
  // Subscribe to the actual wishlist items so related-product hearts rerender
  // immediately after the real API add/remove operation completes.
  const wishlistItems = useWishlistStore((state) => state.items);

  const lightboxTouchStartX = useRef<number | null>(null);
  const selectorsRef = useRef<HTMLDivElement | null>(null);
  const noticeTimer = useRef<number | null>(null);
  const relatedRef = useRef<HTMLDivElement | null>(null);

  const isRelatedWishlisted = (productId: string) =>
    wishlistItems.some((item) => item.productId === String(productId));

  const showNotice = (next: Notice) => {
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    setNotice(next);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  };

  const showWishlistSuccess = (added: boolean) =>
    showNotice({
      title: added ? 'Added to your favourites.' : 'Removed from your favourites.',
      body: added
        ? 'This piece has been saved to your wishlist.'
        : 'This piece has been removed from your saved favourites.',
      tone: 'success',
      icon: 'heart',
    });

  const showWishlistError = (error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unable to update wishlist.';
    if (message === 'AUTH_REQUIRED') {
      // Reuse the site's sign-in modal (owned by the navbar) instead of a toast.
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      setNotice(null);
      window.dispatchEvent(new Event('ardenby-open-auth'));
    } else {
      showNotice({ title: message, tone: 'error', icon: 'heart' });
    }
  };

  const buildWishlistItem = (item: ProductData) => ({
    productId: String(item.id ?? '').trim(),
    slug: String(item.slug ?? ''),
    name: String(item.name ?? 'KOVENIK Product'),
    image: String(item.images?.[0] ?? ''),
    price: Number(item.price ?? 0),
    mrp: Number(item.mrp ?? item.price ?? 0),
  });

  const handleWishlistToggle = async () => {
    if (!product?.id || wishlistBusy) return;

    setWishlistBusy(true);

    try {
      const wasWishlisted = wishlistHas(String(product.id));
      await wishlistToggle(buildWishlistItem(product));
      const nextWishlisted = !wasWishlisted;
      setIsWishlisted(nextWishlisted);
      showWishlistSuccess(nextWishlisted);
    } catch (error) {
      showWishlistError(error);
      setIsWishlisted(wishlistHas(String(product.id)));
    } finally {
      setWishlistBusy(false);
    }
  };

  const toggleRelatedWishlist = async (item: ProductData) => {
    try {
      const wasWishlisted = isRelatedWishlisted(String(item.id));
      await wishlistToggle(buildWishlistItem(item));
      // Backend is the source of truth; refresh after the mutation.
      await wishlistSync();
      showWishlistSuccess(!wasWishlisted);
    } catch (error) {
      showWishlistError(error);
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Data loading (unchanged behaviour)                                       */
  /* ------------------------------------------------------------------------ */

  useEffect(() => {
    let cancelled = false;

    async function loadProduct() {
      if (!slug) return;

      if (!initialProduct) setLoading(true);

      let loadedProduct: ProductData | null = null;

      try {
        loadedProduct = drop ? normalizeProduct(await fetchDrop(slug)) : await fetchProductBySlug(slug);
      } catch (error) {
        if (drop && isNoAccess(error)) {
          if (!cancelled) {
            setNoAccess(true);
            setLoading(false);
          }
          return;
        }
        console.error('Product API error:', error);
      }

      if (cancelled) return;

      // A failed refresh keeps the product that is already on screen.
      if (!loadedProduct && initialProduct) loadedProduct = normalizeProduct(initialProduct);
      setProduct(loadedProduct);

      if (!loadedProduct) {
        setLoading(false);
        return;
      }

      // Show the product now; related products stream in afterwards.
      setLoading(false);

      // Related products: live category endpoint first, static source as fallback.
      try {
        const category =
          loadedProduct.category_slug ?? loadedProduct.category ?? '';

        let apiRelated: ProductData[] = [];

        if (drop) {
          apiRelated = (await fetchDrops())
            .filter((d) => d.id !== loadedProduct!.id)
            .slice(0, 8)
            .map(normalizeProduct);
        } else if (category) {
          const response = await fetch(
            catalogUrl(
              `/api/products?page=1&limit=20&category=${encodeURIComponent(category)}`
            ),
            { cache: 'no-store' }
          );

          if (response.ok) {
            const data = await response.json();
            const list: unknown[] = Array.isArray(data?.products) ? data.products : [];

            apiRelated = list
              .filter((item) => {
                const record = asRecord(item);
                return (
                  record.id !== loadedProduct!.id &&
                  record.slug !== loadedProduct!.slug
                );
              })
              .slice(0, 8)
              .map(normalizeProduct);
          }
        }

        if (!cancelled) setRelated(apiRelated);
      } catch (error) {
        console.error('Related products API error:', error);
        if (!cancelled) setRelated([]);
      }

      if (!cancelled) setLoading(false);
    }

    loadProduct();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialProduct is only the first paint
  }, [slug, drop]);

  useEffect(() => {
    setLightboxOpen(false);
    setLightboxImage(0);
    setOpenAccordion('details');
    setNeedSelection(false);
    // A different product has different variants: never carry a selection over.
    setSelectedSize(null);
    setSelectedColor(null);
    setQuantity(1);
  }, [slug]);

  useEffect(() => {
    let cancelled = false;

    const syncWishlistState = async () => {
      if (!product?.id) {
        if (!cancelled) setIsWishlisted(false);
        return;
      }

      try {
        await wishlistSync();
      } catch (error) {
        console.error('Wishlist sync failed:', error);
      }

      if (!cancelled) {
        setIsWishlisted(wishlistHas(String(product.id)));
      }
    };

    syncWishlistState();

    return () => {
      cancelled = true;
    };
  }, [product?.id, wishlistSync, wishlistHas]);

  // Hide the mobile sticky bar once the site footer is on screen.
  useEffect(() => {
    const element = document.querySelector('footer');
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setFooterInView(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, [loading, product?.id]);

  // Desktop sticky panel: below the header, unless it is taller than the viewport,
  // in which case it pins by its bottom edge so it is never cut off.
  useEffect(() => {
    const element = panelRef.current;
    if (!element) return;
    const update = () => {
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 96;
      const height = element.offsetHeight;
      setStickyTop(
        height + header + 48 > window.innerHeight
          ? `calc(100vh - ${height}px - 24px)`
          : 'calc(var(--header-h, 96px) + 24px)'
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [loading, product?.id]);

  const imageCount = product?.images?.length ?? 0;

  useEffect(() => {
    if (!lightboxOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxOpen(false);
      if (imageCount < 2) return;
      if (event.key === 'ArrowRight') setLightboxImage((c) => (c + 1) % imageCount);
      if (event.key === 'ArrowLeft') setLightboxImage((c) => (c - 1 + imageCount) % imageCount);
    };

    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [lightboxOpen, imageCount]);

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    },
    []
  );

  /* ------------------------------------------------------------------------ */
  /* VARIANT + STOCK RESOLUTION                                               */
  /* One calculation, used by the desktop and mobile layouts alike.           */
  /* Stock is read ONLY from the variant matching the selected size AND color */
  /* (product-level `inventory` is never used, nothing is hardcoded).         */
  /* ------------------------------------------------------------------------ */

  const variants: Variant[] = product?.variants ?? [];
  const sizes: string[] = product?.sizes ?? [];
  const colors: string[] = product?.colors ?? [];

  const needsColor = colors.length > 0;
  const hasVariantSelection = Boolean(selectedSize && (!needsColor || selectedColor));

  const findVariant = (size: string | null, color: string | null) =>
    variants.find(
      (variant) =>
        normalizeText(variant.size) === normalizeText(size) &&
        (!needsColor || normalizeText(variant.color) === normalizeText(color))
    );

  const selectedVariant = hasVariantSelection ? findVariant(selectedSize, selectedColor) : undefined;
  const selectedVariantInventory = parseInventory(selectedVariant?.inventory);

  let stockState: StockState;
  if (variants.length === 0) stockState = 'none';
  else if (!hasVariantSelection) stockState = 'select';
  else if (!selectedVariant) stockState = 'unavailable';
  else if (selectedVariantInventory === null) stockState = 'unknown';
  else if (selectedVariantInventory === 0) stockState = 'out';
  else if (selectedVariantInventory <= LOW_STOCK_THRESHOLD) stockState = 'low';
  else stockState = 'in';

  // Add to Cart is blocked unless the exact variant is verified in stock.
  const stockBlocked =
    stockState === 'unavailable' || stockState === 'unknown' || stockState === 'out';

  const inStock = (variant?: Variant) => (parseInventory(variant?.inventory) ?? 0) > 0;

  // A size is disabled when the chosen color has no in-stock variant of it.
  const sizeSoldOut = (size: string) =>
    needsColor && !selectedColor
      ? !variants.some((v) => normalizeText(v.size) === normalizeText(size) && inStock(v))
      : !inStock(findVariant(size, selectedColor));
  // A color is disabled only when none of its variants has stock.
  const colorSoldOut = (color: string) =>
    !variants.some((v) => normalizeText(v.color) === normalizeText(color) && inStock(v));

  const firstInStockSize = (color: string | null) =>
    sizes.find((size) => inStock(findVariant(size, color))) ?? null;

  // Auto-select the first in-stock color + size once the product is loaded.
  useEffect(() => {
    if (!product || variants.length === 0 || selectedSize || selectedColor) return;
    const color = needsColor ? colors.find((c) => !colorSoldOut(c)) ?? null : null;
    if (needsColor && !color) return;
    const size = firstInStockSize(color);
    if (color) setSelectedColor(color);
    if (size) setSelectedSize(size);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  // Keep the quantity within the verified stock of the selected variant.
  useEffect(() => {
    if (selectedVariantInventory !== null && selectedVariantInventory > 0) {
      setQuantity((q) => Math.min(Math.max(1, q), selectedVariantInventory));
    } else {
      setQuantity(1);
    }
  }, [selectedVariantInventory, selectedVariant?.id]);

  /* ------------------------------------------------------------------------ */
  /* Early returns                                                            */
  /* ------------------------------------------------------------------------ */

  if (loading) {
    return (
      <main className="min-h-screen bg-white px-4 py-12">
        <div className="mx-auto max-w-[1500px]">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="aspect-[4/5] rounded-[16px] kv-skeleton" />
              <div className="hidden aspect-[4/5] rounded-[16px] kv-skeleton lg:block" />
            </div>
            <div className="space-y-4">
              <div className="h-4 w-48 rounded-full kv-skeleton" />
              <div className="h-12 w-3/4 rounded-[8px] kv-skeleton" />
              <div className="h-8 w-40 rounded-full kv-skeleton" />
              <div className="h-44 rounded-[16px] bg-[#E5E5E5]" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (noAccess) return <NotFound />;

  if (!product) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-6 text-center">
        <div>
          <div className="flex justify-center"><KovenikWordmark height={56} /></div>
          <h1 className="mt-4 text-3xl text-[#0A0A0A]">Product not found</h1>
          <p className="mt-2 text-sm text-[#6B6B6B]">This piece may have been removed or the link is incorrect.</p>
          <Link
            href="/shop"
            className="mt-6 inline-flex bg-[#0A0A0A] px-6 py-4 text-[14px] font-semibold uppercase tracking-[0.16em] text-white"
          >
            Back to shop
          </Link>
        </div>
      </main>
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Derived display values                                                   */
  /* ------------------------------------------------------------------------ */

  const price = Number(product.price ?? 0);
  const mrp = product.mrp == null ? undefined : Number(product.mrp);
  const bestPrice = Number(product.bestPrice ?? product.best_price ?? 0);
  const discount = mrp !== undefined ? discountPercent(mrp, price) : 0;
  const images: string[] = product.images ?? [];
  const hasBestOffer = bestPrice > 0 && bestPrice < price;

  const stockView = (() => {
    const pluralItems = (n: number) => (n === 1 ? 'item' : 'items');
    const red = { text: 'text-ds-signal', sub: 'text-ds-signal/80', dot: 'bg-ds-signal' };
    switch (stockState) {
      case 'in':
        return {
          headline: 'In stock',
          detail: `· ${selectedVariantInventory} available in ${selectedSize}`,
          text: 'text-[var(--ink)]',
          sub: 'text-[var(--muted)]',
          dot: 'bg-[var(--ok)]',
          short: `In stock (${selectedVariantInventory})`,
        };
      case 'low':
        return {
          headline: `Only ${selectedVariantInventory} ${pluralItems(selectedVariantInventory ?? 0)} left`,
          detail: selectedSize ? `· in ${selectedSize}` : '',
          text: 'text-[var(--ink)]',
          sub: 'text-[var(--muted)]',
          dot: 'bg-[var(--gold)]',
          short: `Only ${selectedVariantInventory} left`,
        };
      case 'out':
        return { headline: 'Out of stock', detail: '· Please choose another size or colour.', ...red, short: 'Out of stock' };
      case 'unavailable':
        return { headline: 'This size and colour is unavailable', detail: '· Please choose another combination.', ...red, short: 'Unavailable' };
      case 'unknown':
        return {
          headline: 'Stock status unavailable',
          detail: '· Availability could not be confirmed for this variant.',
          text: 'text-[var(--charcoal)]',
          sub: 'text-[var(--muted)]',
          dot: 'bg-[var(--soft)]',
          short: 'Unknown',
        };
      case 'select': {
        const missing =
          !selectedSize && needsColor && !selectedColor
            ? 'a size and colour'
            : !selectedSize
              ? 'a size'
              : 'a colour';
        return {
          headline: `Select ${missing} to check availability`,
          detail: '',
          text: needSelection ? 'text-ds-signal' : 'text-[var(--ink)]',
          sub: 'text-[var(--muted)]',
          dot: 'bg-[var(--line)]',
          short: 'Select variant',
        };
      }
      default:
        return null;
    }
  })();

  /* ------------------------------------------------------------------------ */
  /* Selection handlers                                                       */
  /* ------------------------------------------------------------------------ */

  const chooseSize = (size: string) => {
    setSelectedSize(size);
    setNeedSelection(false);
  };

  const chooseColor = (color: string) => {
    setSelectedColor(color);
    setNeedSelection(false);
    // Never keep a size that this color does not have in stock.
    if (selectedSize && !inStock(findVariant(selectedSize, color))) {
      setSelectedSize(firstInStockSize(color));
    }
  };

  const openSizeGuide = () => setSizeGuideOpen(true);

  /* ------------------------------------------------------------------------ */
  /* Add to Cart                                                              */
  /* Stock is re-checked against the live API on every press; the real cart  */
  /* store (guest + authenticated sync) performs the add with the quantity.   */
  /* ------------------------------------------------------------------------ */

  const handleAddToCart = async () => {
    if (cartBusy || !product) return;

    if (variants.length > 0 && !hasVariantSelection) {
      setNeedSelection(true);
      selectorsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (variants.length === 0 || !selectedSize) {
      showNotice({ title: 'Unable to add to cart', body: 'This product has no purchasable variant.', tone: 'error', icon: 'bag' });
      return;
    }

    setCartBusy(true);
    try {
      let latest: ProductData | null = null;
      try {
        // A drop is only served by /api/drops; /api/products answers 404 for it.
        latest = drop ? normalizeProduct(await fetchDrop(product.slug)) : await fetchProductBySlug(product.slug);
      } catch (error) {
        if (drop && isNoAccess(error)) {
          // The drop ended while the page was open.
          setNoAccess(true);
          return;
        }
        console.error('Stock re-check failed:', error);
      }
      if (!latest) {
        showNotice({ title: 'Could not verify stock', body: 'Please check your connection and try again.', tone: 'error', icon: 'bag' });
        return;
      }
      setProduct(latest);

      const latestVariants = latest.variants ?? [];
      const variant = latestVariants.find(
        (v) =>
          normalizeText(v.size) === normalizeText(selectedSize) &&
          (!needsColor || normalizeText(v.color) === normalizeText(selectedColor))
      );
      const available = parseInventory(variant?.inventory);

      if (!variant?.id || available === null || available <= 0) {
        showNotice({ title: 'Out of stock', body: 'This size and color just sold out. Please choose another.', tone: 'error', icon: 'bag' });
        return;
      }
      if (quantity > available) {
        setQuantity(available);
        showNotice({ title: `Only ${available} ${available === 1 ? 'item' : 'items'} left`, body: 'Quantity adjusted to what is in stock.', tone: 'error', icon: 'bag' });
        return;
      }

      const added = await addCartItem(
        {
          productId: latest.id,
          variantId: variant.id,
          slug: latest.slug,
          name: latest.name,
          image: latest.images?.[0] ?? '',
          size: variant.size,
          color: variant.color,
          price: Number(latest.price ?? 0),
          mrp: latest.mrp == null ? undefined : Number(latest.mrp),
        } as unknown as Parameters<typeof addCartItem>[0],
        quantity
      );
      if (added) {
        showNotice({
          title: 'Added to cart',
          body: [latest.name, variant.size, variant.color].filter(Boolean).join(' · '),
          tone: 'success',
          icon: 'bag',
          action: { label: 'View cart', href: '/cart' },
        });
      }
    } finally {
      setCartBusy(false);
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Gallery handlers                                                         */
  /* ------------------------------------------------------------------------ */

  const openLightbox = (index: number) => {
    setLightboxImage(index);
    setLightboxOpen(true);
  };

  const goToLightboxImage = (direction: number) => {
    if (images.length < 2) return;

    setLightboxImage((current) => {
      const next = current + direction;
      if (next < 0) return images.length - 1;
      if (next >= images.length) return 0;
      return next;
    });
  };

  const handleLightboxTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    lightboxTouchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleLightboxTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (lightboxTouchStartX.current == null) return;

    const endX = event.changedTouches[0]?.clientX ?? lightboxTouchStartX.current;
    const distance = endX - lightboxTouchStartX.current;

    if (Math.abs(distance) > 45) {
      goToLightboxImage(distance < 0 ? 1 : -1);
    }

    lightboxTouchStartX.current = null;
  };

  /* ------------------------------------------------------------------------ */
  /* Render helpers                                                           */
  /* ------------------------------------------------------------------------ */

  const renderStockIndicator = () =>
    stockView ? (
      <div
        role="status"
        aria-live="polite"
        data-stock-state={stockState}
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] leading-6"
      >
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${stockView.dot}`} />
        <span className={`font-semibold ${stockView.text}`}>{stockView.headline}</span>
        {stockView.detail && <span className={stockView.sub}>{stockView.detail}</span>}
      </div>
    ) : null;

  const selectedColorLabel = selectedColor ? selectedColor : needsColor ? 'Choose a colour' : '';

  // Visible SKU: the selected variant's SKU, otherwise the product's own SKU if the API provides one.
  const displaySku = (selectedVariant?.sku || product.sku || '').trim();

  const copySku = async () => {
    try {
      await navigator.clipboard.writeText(displaySku);
      setSkuCopied(true);
      window.setTimeout(() => setSkuCopied(false), 1600);
    } catch {
      setSkuCopied(false);
    }
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'details', label: 'Fabric & details' },
    { key: 'description', label: 'About this piece' },
    { key: 'size', label: 'Fit & sizing' },
    { key: 'returns', label: 'Delivery & returns' },
  ];

  const collectionName = product.categoryLabel || product.category || '';
  const realText = (value?: string) => (value && !/to be confirmed/i.test(value) ? value : '');

  // Pills on the first photos: only attributes the product data really carries.
  const galleryLabels = [
    product.fit ? `${product.fit} fit` : '',
    realText(product.fabric),
    realText(product.coverage),
  ].filter(Boolean);

  const specRows: [string, string][] = [];
  const addSpec = (label: string, value?: string) => {
    if (value) specRows.push([label, value]);
  };
  addSpec('Fit', product.fit);
  addSpec('Fabric', realText(product.fabric));
  addSpec('Print / Coverage', realText(product.coverage));
  addSpec('Collection', collectionName);
  addSpec('SKU', displaySku);

  // At most two badges, only from flags the product really carries.
  const badges = [
    product.bestSeller && 'Bestseller',
    product.limitedEdition && 'Limited edition',
    product.newArrival && 'New arrival',
    product.trending && 'Trending',
  ]
    .filter((label): label is string => Boolean(label))
    .slice(0, 2);

  const reviewCountNum = Number(product.review_count) || 0;
  const goToReviews = () => {
    document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.history.replaceState(null, '', '#reviews');
  };

  const shareUrl = mounted ? window.location.href : '';
  const shareText = `${product.name} | KOVENIK`;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showNotice({ title: 'Link copied', tone: 'success', icon: 'bag' });
    } catch {
      showNotice({ title: 'Could not copy the link', tone: 'error', icon: 'bag' });
    }
  };

  const scrollRelated = (direction: 1 | -1) => {
    const el = relatedRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' });
  };

  const renderTabBody = (key: TabKey) => {
    switch (key) {
      case 'details':
        return (
          <div className="space-y-4">
            {(realText(product.fabric) || realText(product.fabricDetails) || realText(product.washCare)) && (
              <div>
                <p className="font-semibold text-[var(--ink)]">Material &amp; care</p>
                {realText(product.fabric) && <p>{realText(product.fabric)}</p>}
                {realText(product.fabricDetails) && <p>{realText(product.fabricDetails)}</p>}
                {realText(product.washCare) && <p>{realText(product.washCare)}</p>}
              </div>
            )}
            {specRows.length > 0 && (
              <dl>
                {specRows.map(([term, value]) => (
                  <div key={term} className="grid grid-cols-[40%_minmax(0,1fr)] gap-x-4 py-1">
                    <dt className="text-[var(--soft)]">{term}</dt>
                    <dd className="break-words text-[var(--ink)]">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {(SUPPORT_EMAIL || SUPPORT_PHONE) && (
              <div>
                <p className="font-semibold text-[var(--ink)]">Support</p>
                {SUPPORT_EMAIL && (
                  <p>
                    <a className="underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                  </p>
                )}
                {SUPPORT_PHONE && (
                  <p>
                    <a className="underline underline-offset-4" href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`}>{SUPPORT_PHONE}</a>
                  </p>
                )}
              </div>
            )}
            {!realText(product.fabric) && !realText(product.fabricDetails) && !realText(product.washCare) && specRows.length === 0 && (
              <p>Details are not available for this product.</p>
            )}
          </div>
        );
      case 'description':
        return (
          <>
            <p>{product.description || 'No specific description provided for this style.'}</p>
            <p className="mt-4 text-[13px] text-[var(--soft)]">
              Product images are for illustration. Actual colour, print placement and fit may vary slightly.
            </p>
          </>
        );
      case 'size':
        return (
          <>
            {sizes.length > 0 ? (
              <p>
                <strong className="font-semibold text-[var(--ink)]">Available sizes:</strong> {sizes.join(', ')}
              </p>
            ) : (
              <p>Size information is not available for this product.</p>
            )}
            {product.fit && (
              <p className="mt-4">
                <strong className="font-semibold text-[var(--ink)]">Fit:</strong> {product.fit}
              </p>
            )}
            <button
              type="button"
              onClick={openSizeGuide}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 text-[14px] text-[var(--ink)] underline underline-offset-4"
            >
              <Ruler className="h-4 w-4" /> Open size guide
            </button>
          </>
        );
      default:
        return (
          <>
            <p>
              Easy {RETURN_WINDOW_DAYS}-day returns from the date of delivery. Items must be
              unused, unwashed, and with all original tags intact.
            </p>
            <p className="mt-4">Cash on delivery is available. Shipping is a flat ₹49 per order, and free for KOVENIK members.</p>
          </>
        );
    }
  };

  const categoryHref = drop ? '/drops' : `/shop?category=${encodeURIComponent(product.category_slug ?? product.category ?? '')}`;

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  return (
    <main
      data-kovenik-product
      style={{ fontFamily: 'var(--font-inter), system-ui, -apple-system, "Segoe UI", sans-serif' }}
      className="relative min-h-screen overflow-x-clip bg-[var(--ivory)] pb-[calc(10rem+env(safe-area-inset-bottom))] text-[var(--ink)] md:pb-28 lg:pb-16"
    >
      <style>{FADE_CSS}</style>

      {/* BREADCRUMB */}
      <nav aria-label="Breadcrumb" className="mx-auto w-full max-w-[1500px] px-4 pt-4 text-[13px] text-[var(--soft)] sm:px-6 lg:px-12 lg:pt-6">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <li><Link href="/" className="hover:text-[var(--ink)] hover:underline">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href={drop ? '/drops' : '/shop'} className="hover:text-[var(--ink)] hover:underline">{drop ? 'Drops' : 'Shop'}</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href={categoryHref} className="hover:text-[var(--ink)] hover:underline">{collectionName || 'Products'}</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-[var(--ink)]">{product.name}</li>
        </ol>
      </nav>

      <section className="mx-auto w-full max-w-[1500px] pt-4 lg:px-12 lg:pt-6">
        <div className="grid items-start lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-x-12">
          {/* GALLERY: 2-column photo grid (desktop) / swipeable carousel (mobile) */}
          <ProductGallery key={product.id} images={images} name={product.name} labels={galleryLabels} onOpenFullscreen={openLightbox} />

          {/* INFO PANEL: sticky on desktop */}
          <div
            ref={panelRef}
            style={{ top: stickyTop }}
            className="min-w-0 px-4 pb-8 pt-6 sm:px-6 lg:sticky lg:self-start lg:p-0"
          >
            <div className="flex flex-col gap-[24px]">
              {/* Badges */}
              {badges.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {badges.map((label, index) => (
                    <span
                      key={label}
                      className={`rounded-full border border-[var(--ink)] px-[12px] py-[6px] text-[13px] font-semibold uppercase leading-none tracking-[0.1em] ${
                        index === 0 ? 'bg-[var(--ink)] text-white' : 'text-[var(--ink)]'
                      }`}
                    >
                      {label}
                    </span>
                  ))}
                </div>
              )}

              {/* Title + category */}
              <div>
                <h1 className="kv-product-name text-[28px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--ink)] lg:text-[34px]">
                  {product.name}
                </h1>
                {collectionName && (
                  <p className="mt-2 text-[14px] text-[var(--muted)]">{collectionName}</p>
                )}
                {Number(product.review_count) > 0 && Number(product.rating) > 0 && (
                  <a
                    href="#reviews"
                    onClick={(event) => {
                      event.preventDefault();
                      goToReviews();
                    }}
                    aria-label={`Rated ${Number(product.rating).toFixed(1)} out of 5 from ${product.review_count} reviews. Read reviews`}
                    className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-[14px] text-[var(--ink)] hover:underline"
                  >
                    <span className="flex items-center" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-4 w-4 ${n <= Math.round(Number(product.rating)) ? 'fill-ds-signal text-ds-signal' : 'text-[#E5E5E5]'}`}
                        />
                      ))}
                    </span>
                    <span className="font-semibold">{Number(product.rating).toFixed(1)}</span>
                    <span className="text-[var(--muted)]">({product.review_count} {Number(product.review_count) === 1 ? 'review' : 'reviews'})</span>
                  </a>
                )}
              </div>

              {/* Price: member price pill leads, regular price beside it, tax note below */}
              <PdpPriceBlock productId={product.id} price={price} mrp={mrp} discount={discount} />

              {/* Offer line */}
              {hasBestOffer && <CouponOfferLine couponPrice={bestPrice} />}

              {/* COLOUR + SIZE */}
              <div ref={selectorsRef} className="scroll-mt-[calc(var(--header-h,96px)+16px)] space-y-[24px]">
                {colors.length > 0 && (
                  <div>
                    <p className="text-[14px] text-[var(--muted)]">
                      Colour: <span className="font-semibold text-[var(--ink)]">{selectedColorLabel}</span>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3 px-1 pb-1 pt-1" role="group" aria-label="Select colour">
                      {colors.map((color) => {
                        const active = normalizeText(selectedColor) === normalizeText(color);
                        const soldOut = colorSoldOut(String(color));
                        const paint = mounted ? swatchColor(String(color)) : null;

                        return paint ? (
                          <button
                            key={color}
                            type="button"
                            title={String(color)}
                            aria-label={soldOut ? `${color}, unavailable` : String(color)}
                            aria-pressed={active}
                            disabled={soldOut && !active}
                            onClick={() => chooseColor(String(color))}
                            className={`kv-opt flex min-h-[44px] flex-col items-center gap-2 ${soldOut && !active ? 'cursor-not-allowed opacity-45' : ''}`}
                          >
                            <span
                              className="relative block h-[36px] w-[36px] rounded-full border border-black/15"
                              style={{
                                backgroundColor: paint,
                                boxShadow: active ? '0 0 0 3px #fff, 0 0 0 5px #0A0A0A' : undefined,
                              }}
                            >
                              {soldOut && (
                                <span aria-hidden="true" className="absolute left-0 top-1/2 h-px w-full -rotate-45 bg-[var(--ink)]/70" />
                              )}
                            </span>
                            <span className={`text-[13px] leading-none ${active ? 'font-bold text-[var(--ink)]' : 'text-[var(--muted)]'}`}>
                              {color}
                            </span>
                          </button>
                        ) : (
                          <button
                            key={color}
                            type="button"
                            aria-pressed={active}
                            disabled={soldOut && !active}
                            onClick={() => chooseColor(String(color))}
                            className={`kv-opt h-11 rounded-[8px] border px-4 text-[14px] font-semibold ${
                              active
                                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                                : `border-[#6B6B6B] bg-white text-[var(--ink)] hover:border-[var(--ink)] ${soldOut ? 'opacity-55 line-through' : ''}`
                            }`}
                          >
                            {color}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {sizes.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-[14px] font-semibold text-[var(--ink)]">Choose your size</p>
                      <button
                        type="button"
                        onClick={openSizeGuide}
                        className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-semibold text-[var(--ink)] underline underline-offset-4 transition-colors duration-200 hover:text-ds-signal"
                      >
                        <Ruler className="h-4 w-4" aria-hidden="true" /> Size guide
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-6" role="group" aria-label="Select size" aria-describedby={needSelection ? 'size-error' : undefined}>
                      {sizes.map((size) => {
                        const active = normalizeText(selectedSize) === normalizeText(size);
                        const soldOut = sizeSoldOut(String(size));
                        return (
                          <button
                            key={size}
                            type="button"
                            aria-pressed={active}
                            aria-label={soldOut ? `${size}, out of stock` : String(size)}
                            disabled={soldOut}
                            onClick={() => chooseSize(String(size))}
                            className={`kv-opt relative h-11 overflow-hidden rounded-[8px] border text-[14px] font-semibold disabled:cursor-not-allowed ${
                              active
                                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                                : soldOut
                                  ? 'border-[#E5E5E5] bg-[#E5E5E5] text-[#6B6B6B]'
                                  : `bg-white text-[var(--ink)] hover:border-[var(--ink)] ${needSelection ? 'border-ds-signal' : 'border-[#6B6B6B]'}`
                            }`}
                          >
                            {size}
                            {soldOut && !active && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-0"
                                style={{
                                  background:
                                    'linear-gradient(to top right, transparent calc(50% - 0.5px), #6B6B6B calc(50% - 0.5px), #6B6B6B calc(50% + 0.5px), transparent calc(50% + 0.5px))',
                                }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {needSelection && (
                      <p id="size-error" role="alert" className="mt-2 text-[13px] font-semibold text-ds-signal">
                        Pick a size to continue
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Stock */}
              {stockView && renderStockIndicator()}

              {/* QUANTITY, then ADD TO CART + WISHLIST side by side (mobile: Add to cart lives in the sticky bar) */}
              {variants.length > 0 && (
                <div className="flex items-center gap-4">
                  <span id="qty-label" className="text-[14px] font-semibold text-[var(--ink)]">Quantity</span>
                  <div
                    className="inline-flex h-12 w-[132px] flex-none items-center justify-between rounded-[8px] border border-[#6B6B6B] bg-white"
                    role="group"
                    aria-labelledby="qty-label"
                  >
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="flex h-full w-11 items-center justify-center rounded-l-[8px] text-[var(--ink)] transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5] disabled:opacity-35"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-8 text-center text-[15px] font-semibold tabular-nums" aria-live="polite">{quantity}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={selectedVariantInventory === null || quantity >= selectedVariantInventory}
                      onClick={() => setQuantity((q) => q + 1)}
                      className="flex h-full w-11 items-center justify-center rounded-r-[8px] text-[var(--ink)] transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5] disabled:opacity-35"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              <div className="hidden grid-cols-2 gap-3 lg:grid">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={stockBlocked || cartBusy}
                  aria-busy={cartBusy}
                  className="flex h-12 min-w-0 items-center justify-center gap-3 rounded-[8px] bg-ds-signal text-[14px] font-semibold uppercase tracking-[0.12em] text-white transition-colors duration-200 hover:bg-[#0A0A0A] active:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {cartBusy ? <Loader2 className="h-[18px] w-[18px] animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />}
                  {cartBusy ? 'Adding…' : stockState === 'out' ? 'Out of stock' : 'Add to cart'}
                </button>

                <button
                  type="button"
                  aria-pressed={isWishlisted}
                  onClick={handleWishlistToggle}
                  disabled={wishlistBusy}
                  className="flex h-12 min-w-0 items-center justify-center gap-2 rounded-[8px] border border-[var(--ink)] bg-white text-[14px] font-semibold uppercase tracking-[0.12em] text-[var(--ink)] transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5] disabled:opacity-60"
                >
                  Wishlist
                  <Heart className={`h-[18px] w-[18px] ${isWishlisted ? 'fill-ds-signal text-ds-signal' : ''}`} aria-hidden="true" />
                </button>
              </div>

              {/* Share */}
              <div className="flex flex-wrap items-center gap-1 text-[13px] text-[var(--muted)]">
                <span className="mr-1">Share</span>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Share on WhatsApp"
                  className="flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5]"
                >
                  <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Share on X"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-[15px] font-bold transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5]"
                >
                  <span aria-hidden="true">X</span>
                </a>
                <button
                  type="button"
                  onClick={copyLink}
                  aria-label="Copy link"
                  className="flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5]"
                >
                  <Link2 className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </div>

              <DeliveryAndTrust fit={product.fit} productName={product.name} />

              {/* Returns card */}
              <div className="flex items-start gap-3 rounded-[16px] border border-[#E5E5E5] bg-white p-4 text-[14px] text-[var(--charcoal)]">
                <RotateCcw className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <p>
                  This product is eligible for return under our {RETURN_WINDOW_DAYS}-day return policy. Cash on delivery available.
                </p>
              </div>

              {/* Accordion: first section open by default */}
              <div className="overflow-hidden rounded-[16px] border border-[#E5E5E5] bg-white">
                {tabs.map(({ key, label }, index) => {
                  const open = openAccordion === key;
                  return (
                    <div key={key} className={index > 0 ? 'border-t border-[#E5E5E5]' : ''}>
                      <h2>
                        <button
                          type="button"
                          id={`acc-btn-${key}`}
                          aria-expanded={open}
                          aria-controls={`acc-${key}`}
                          onClick={() => setOpenAccordion(open ? null : key)}
                          className="flex min-h-[52px] w-full items-center justify-between gap-4 px-4 text-left text-[14px] font-semibold text-[var(--ink)] transition-colors duration-200 hover:bg-[#E5E5E5]"
                        >
                          {label}
                          <ChevronDown aria-hidden="true" className={`h-[18px] w-[18px] shrink-0 transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
                        </button>
                      </h2>
                      <div
                        id={`acc-${key}`}
                        role="region"
                        aria-labelledby={`acc-btn-${key}`}
                        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                      >
                        <div className={`overflow-hidden ${open ? '' : 'invisible'}`}>
                          <div className="px-4 pb-4 text-[14px] leading-[1.7] text-[var(--charcoal)]">{renderTabBody(key)}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="border-t border-[#E5E5E5]">
                  <button
                    type="button"
                    onClick={goToReviews}
                    className="flex min-h-[52px] w-full items-center justify-between gap-4 px-4 text-left text-[14px] font-semibold text-[var(--ink)] transition-colors duration-200 hover:bg-[#E5E5E5]"
                  >
                    Reviews ({reviewCountNum})
                    <ChevronRight className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CUSTOMER REVIEWS */}
      <ProductReviews
        slug={product.slug || slug}
        productName={product.name}
        productImage={images[0]}
        variantLabel={[selectedSize, selectedColor].filter(Boolean).join(' / ')}
      />

      {/* RELATED PRODUCTS: carousel, 4 per row on desktop, 2 on mobile */}
      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mx-auto mt-16 w-full max-w-[1500px] px-4 sm:px-6 lg:mt-[96px] lg:px-12">
          {/* One line on every screen: title left, "View all" (and desktop arrows) right. Mobile swipes, so no arrows there. */}
          <div className="flex items-center justify-between gap-3">
            <h2 id="related-heading" className="min-w-0 whitespace-nowrap text-[20px] font-bold leading-none tracking-[-0.01em] text-[var(--ink)] sm:text-[22px] lg:text-[26px]">You may also like</h2>
            <div className="flex shrink-0 items-center gap-2">
              <Link href={categoryHref} className="whitespace-nowrap text-[13px] font-semibold uppercase tracking-[0.08em] text-[var(--ink)] underline underline-offset-4 hover:text-ds-signal sm:mr-2 sm:text-[14px]">View all</Link>
              {(['prev', 'next'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  aria-label={dir === 'prev' ? 'Previous products' : 'Next products'}
                  onClick={() => scrollRelated(dir === 'prev' ? -1 : 1)}
                  className="hidden h-11 w-11 items-center sm:flex justify-center rounded-full border border-[#E5E5E5] bg-white text-[var(--ink)] transition-colors duration-200 hover:border-[var(--ink)] hover:bg-[#E5E5E5] active:bg-[#E5E5E5]"
                >
                  {dir === 'prev' ? <ChevronLeft className="h-5 w-5" aria-hidden="true" /> : <ChevronRight className="h-5 w-5" aria-hidden="true" />}
                </button>
              ))}
            </div>
          </div>

          <div ref={relatedRef} className="kv-swiper -mx-1 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-4 pt-1 sm:gap-4 lg:mt-6 lg:gap-6">
            {related.map((item, index) => {
              const itemPrice = Number(item.price ?? 0);
              const itemMrp = item.mrp == null ? undefined : Number(item.mrp);
              const itemImage = item.images?.[0];
              const itemWishlisted = isRelatedWishlisted(String(item.id));
              const href = pageHref(item.slug);

              return (
                <article
                  key={item.id || item.slug}
                  className="group relative w-[calc(50%-6px)] min-w-0 sm:w-[calc(50%-8px)] shrink-0 snap-start rounded-[16px] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,0,0,0.10)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:w-[calc(25%-18px)]"
                >
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[16px] bg-[#E5E5E5]">
                    <Link href={href} aria-label={item.name} className="absolute inset-0 block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]">
                      {itemImage ? (
                        // next/image runs the Cloudinary loader: a small WebP sized to the card, not the 2 MB original PNG.
                        <Image
                          src={itemImage}
                          alt={item.name}
                          fill
                          sizes="(min-width: 1024px) 25vw, 50vw"
                          className="object-cover object-top"
                          loading={index > 1 ? 'lazy' : 'eager'}
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center px-2 text-center text-[13px] text-[var(--soft)]">No image available</span>
                      )}
                    </Link>

                    {Boolean(item.bestSeller || item.best_seller) && (
                      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-[var(--ink)] px-[10px] py-[6px] text-[13px] font-semibold uppercase leading-none tracking-[0.08em] text-white">
                        Bestseller
                      </span>
                    )}

                    <button
                      type="button"
                      aria-label={itemWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                      aria-pressed={itemWishlisted}
                      onClick={() => toggleRelatedWishlist(item)}
                      className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-[var(--ink)] transition-colors duration-200 hover:bg-white active:scale-95"
                    >
                      <Heart className={`h-4 w-4 ${itemWishlisted ? 'fill-ds-signal text-ds-signal' : ''}`} strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex min-w-0 flex-col gap-1 px-1 pb-3 pt-3">
                    <Link
                      href={href}
                      title={item.name}
                      className="line-clamp-1 text-[14px] font-semibold leading-[1.3] text-[var(--ink)] hover:underline lg:text-[15px]"
                    >
                      {item.name}
                    </Link>
                    {(item.categoryLabel || item.category) && (
                      <p className="line-clamp-1 text-[13px] text-[var(--soft)]">{item.categoryLabel || item.category}</p>
                    )}
                    <MemberPriceTag productId={item.id} price={itemPrice} pill className="!mt-1 !rounded-[8px] !bg-[#0A0A0A] !text-white hover:!bg-ds-signal" />
                    <p className="flex flex-wrap items-baseline gap-x-2 text-[15px]">
                      <span className="font-medium text-[var(--ink)]">{formatINR(itemPrice)}</span>
                      {itemMrp !== undefined && itemMrp > itemPrice && (
                        <span className="text-[13px] text-[var(--soft)] line-through">{formatINR(itemMrp)}</span>
                      )}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* BRAND STRIP */}
      <section aria-label="About KOVENIK" className="mt-16 w-full bg-ds-signal px-4 py-6 text-center lg:mt-[96px]">
        <p className="text-[18px] font-semibold uppercase tracking-[0.18em] text-white lg:text-[24px]">Premium brand KOVENIK</p>
      </section>

      {/* MOBILE STICKY BAR: price + Add to cart; hides at the footer */}
      {!footerInView && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E5E5] bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="min-w-0 shrink-0">
              <p className="text-[18px] font-medium leading-none text-[var(--ink)]">{formatINR(price)}</p>
              {mrp !== undefined && mrp > price && (
                <p className="mt-1 text-[13px] leading-none text-[var(--soft)] line-through">{formatINR(mrp)}</p>
              )}
            </div>
            <button
              type="button"
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              aria-pressed={isWishlisted}
              onClick={handleWishlistToggle}
              disabled={wishlistBusy}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border border-[var(--ink)] bg-white text-[var(--ink)] transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5] disabled:opacity-60"
            >
              <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-ds-signal text-ds-signal' : ''}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={stockBlocked || cartBusy}
              aria-busy={cartBusy}
              className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-[8px] bg-ds-signal text-[14px] font-semibold uppercase tracking-[0.12em] text-white transition-colors duration-200 hover:bg-[#0A0A0A] active:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {cartBusy ? <Loader2 className="h-[18px] w-[18px] animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />}
              {cartBusy ? 'Adding…' : stockState === 'out' ? 'Out of stock' : 'Add to cart'}
            </button>
          </div>
        </div>
      )}

      {/* TOAST (cart, wishlist and share feedback) */}
      {notice && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed left-1/2 top-5 z-[10000] w-[calc(100%-2rem)] max-w-[380px] -translate-x-1/2"
          role="status"
          aria-live="polite"
        >
          <div
            className={`relative flex items-start gap-3 rounded-[16px] border bg-white px-4 py-4 text-[var(--ink)] shadow-[0_12px_32px_rgba(0,0,0,0.10)] ${notice.tone === 'error' ? 'border-ds-signal' : 'border-[var(--ink)]'}`}
          >
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center ${notice.tone === 'error' ? 'text-ds-signal' : 'text-[var(--ink)]'}`}>
              {notice.icon === 'heart' ? <Heart className="h-[18px] w-[18px] fill-current" aria-hidden="true" /> : notice.tone === 'success' ? <Check className="h-[18px] w-[18px]" aria-hidden="true" /> : <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />}
            </span>

            <div className="min-w-0 flex-1 pr-8">
              <p className="text-[14px] font-semibold leading-5">{notice.title}</p>
              {notice.body && <p className="mt-1 text-[13px] leading-5 text-[var(--muted)]">{notice.body}</p>}
              {notice.action && (
                <Link href={notice.action.href} className="mt-2 inline-flex min-h-[44px] items-center text-[13px] font-semibold underline underline-offset-4">
                  {notice.action.label}
                </Link>
              )}
            </div>

            <button
              type="button"
              onClick={() => setNotice(null)}
              className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center text-[var(--muted)] transition-colors duration-200 hover:text-[var(--ink)]"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>,
        document.body
      )}

      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />

      {/* FULL SCREEN IMAGE VIEWER */}
      {lightboxOpen && images.length > 0 && typeof document !== 'undefined' && createPortal(
        <div
          className="pointer-events-auto fixed inset-0 z-[9999] flex h-dvh w-dvw items-center justify-center overscroll-none bg-black/75 backdrop-blur-xl"
          role="dialog"
          aria-modal="true"
          aria-label="Product image viewer"
          onTouchStart={handleLightboxTouchStart}
          onTouchEnd={handleLightboxTouchEnd}
        >
          <button type="button" onClick={() => setLightboxOpen(false)} className="absolute left-4 top-[calc(1rem+env(safe-area-inset-top))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.92] text-[#0A0A0A]" aria-label="Close image viewer">
            <X className="h-5 w-5" />
          </button>

          <div className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] z-20 rounded-full bg-white/[0.92] px-4 py-2 text-[13px] font-semibold text-[#0A0A0A]">
            {lightboxImage + 1} / {images.length}
          </div>

          {images.length > 1 && (
            <button type="button" onClick={() => goToLightboxImage(-1)} className="absolute left-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.92] text-[#0A0A0A]" aria-label="Previous image"><ChevronLeft className="h-5 w-5" /></button>
          )}

          <div className="flex h-dvh w-full items-center justify-center p-0">
            <img
              src={cdnImage(images[lightboxImage], 1800)}
              alt={`${product.name} fullscreen`}
              className="block h-auto max-h-[calc(100dvh-5rem)] w-auto max-w-[calc(100vw-1rem)] select-none object-contain"
              draggable={false}
            />
          </div>

          {images.length > 1 && (
            <button type="button" onClick={() => goToLightboxImage(1)} className="absolute right-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.92] text-[#0A0A0A]" aria-label="Next image"><ChevronRight className="h-5 w-5" /></button>
          )}
        </div>,
        document.body
      )}
    </main>
  );
}
