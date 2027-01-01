import { apiUrl } from '@/lib/api-url';
import type { PublicBanner } from '@/lib/banner-api';
import type { Drop } from '@/lib/drops-api';
import { normalizeApiProduct, type ApiProduct } from '@/lib/home-products';
import type { Product } from '@/types';

/*
 * Catalogue reads done on the server, so the page HTML already holds the data (no waiting for JavaScript and
 * API calls before anything shows). The pages are cached and rebuilt in the background (ISR).
 *
 * If the backend is slow or asleep while a page is being rebuilt, the read throws: Next.js then keeps serving
 * the last good copy and tries again later, instead of replacing it with an empty page. During the build there
 * is no earlier copy, so the read returns null and the browser loads the data itself.
 */

const REVALIDATE_S = 60;
const BUILDING = process.env.NEXT_PHASE === 'phase-production-build';
const KEEP_LAST_GOOD_PAGE = process.env.NODE_ENV === 'production' && !BUILDING;
// A sleeping backend needs about 25s to wake up. The rebuild runs in the background, so it can wait for it
// without holding up a visitor; 20s stays inside Vercel's function limit and wakes the backend for the next try.
const TIMEOUT_MS = BUILDING ? 40_000 : 20_000;

async function getJson(path: string): Promise<unknown | null> {
  try {
    const res = await fetch(apiUrl(path), {
      next: { revalidate: REVALIDATE_S },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${path} answered ${res.status}`);
    return await res.json();
  } catch (error) {
    if (KEEP_LAST_GOOD_PAGE) throw error;
    return null;
  }
}

export async function getServerBanners(): Promise<PublicBanner[] | null> {
  const data = await getJson('/api/banners');
  const list = (data as { banners?: unknown } | null)?.banners;
  if (!Array.isArray(list)) return null;
  return list.filter(
    (b): b is PublicBanner =>
      Boolean(b) && typeof b.id === 'string' && typeof b.name === 'string' && typeof b.imageUrl === 'string',
  );
}

export async function getServerHomeProducts(): Promise<Product[] | null> {
  const data = await getJson('/api/products?page=1&limit=100');
  if (!data) return null;
  const payload = data as { products?: ApiProduct[]; data?: ApiProduct[] };
  const list: ApiProduct[] = Array.isArray(payload.products)
    ? payload.products
    : Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(data)
        ? (data as ApiProduct[])
        : [];
  const products = list.map((p) => normalizeApiProduct(p)).filter((p) => Boolean(p.id && p.slug && p.name));
  return products.length > 0 ? products : null;
}

/** The live Featured Drops. */
export async function getServerDrops(): Promise<Drop[] | null> {
  const list = (await getJson('/api/drops') as { drops?: unknown } | null)?.drops;
  return Array.isArray(list) ? (list as Drop[]) : null;
}

/** The raw product list for the shop page. */
export async function getServerShopProducts<T>(): Promise<T[] | null> {
  const list = (await getJson('/api/products?page=1&limit=1000') as { products?: unknown } | null)?.products;
  return Array.isArray(list) && list.length > 0 ? (list as T[]) : null;
}

/** The raw categories for the shop page. */
export async function getServerCategories<T>(): Promise<T[] | null> {
  const list = (await getJson('/api/categories') as { categories?: unknown } | null)?.categories;
  return Array.isArray(list) && list.length > 0 ? (list as T[]) : null;
}
