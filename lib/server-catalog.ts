import { apiUrl } from '@/lib/api-url';
import type { PublicBanner } from '@/lib/banner-api';
import { normalizeApiProduct, type ApiProduct } from '@/lib/home-products';
import type { Product } from '@/types';

/*
 * Catalogue reads done on the server, so the home page HTML already holds the hero banners and the products
 * (no waiting for JavaScript and two API calls before anything shows). The page is cached and rebuilt in the
 * background (ISR). If the backend is slow or asleep, these return null and the page falls back to loading
 * the data in the browser exactly as before.
 */

const REVALIDATE_S = 60;
const TIMEOUT_MS = 6000;

async function getJson(path: string): Promise<unknown | null> {
  try {
    const res = await fetch(apiUrl(path), {
      next: { revalidate: REVALIDATE_S },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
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
