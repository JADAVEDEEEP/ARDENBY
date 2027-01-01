import { apiUrl, catalogUrl } from '@/lib/api-url';
import { CustomerApiError } from '@/lib/customer-api';

/** Featured Drops (backend /api/drops): public, the same live drops for guests, customers and members. */

export type DropImage = { id: string; image_url: string; sort_order: number; is_primary: number };
export type DropVariant = { id: string; size: string; color: string; inventory: number | string; sku?: string | null };

export type Drop = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  fit: string;
  fabric: string;
  price: number | string;
  mrp: number | string;
  inventory: number | string;
  drop_title: string;
  display_order: number;
  starts_at: string | null;
  ends_at: string | null;
  images: DropImage[];
  variants: DropVariant[];
};

/** The drop does not exist or is not live. */
export const isNoAccess = (error: unknown) => error instanceof CustomerApiError && error.status === 404;

/** No session is sent: signed out visitors, and an expired session, must still see the drops. */
async function dropRequest<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store' });
  } catch {
    throw new CustomerApiError('We could not reach the server. Check your connection and try again.', 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new CustomerApiError(data?.message || 'Something went wrong. Please try again.', response.status, data?.code);
  }
  return data as T;
}

/** A cached list can be a little old: a drop whose end time has passed is left out. */
const notEnded = (drop: Drop) => !drop.ends_at || new Date(drop.ends_at).getTime() > Date.now();

/** The live drops, from the site's own CDN cache (see app/api/cdn). */
export async function fetchDrops(): Promise<Drop[]> {
  const data = await dropRequest<{ drops: Drop[] }>(catalogUrl('/api/drops'));
  return Array.isArray(data?.drops) ? data.drops.filter(notEnded) : [];
}

/** One drop, straight from the backend so its stock is exact. The page already shows the cached copy meanwhile. */
export async function fetchDrop(slug: string): Promise<Drop> {
  const data = await dropRequest<{ product: Drop }>(apiUrl(`/api/drops/${encodeURIComponent(slug)}`));
  return data.product;
}

export const dropImage = (drop: Pick<Drop, 'images'>) =>
  (drop.images.find((i) => Number(i.is_primary)) || drop.images[0])?.image_url || '';
