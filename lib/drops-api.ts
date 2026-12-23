import { customerRequest, CustomerApiError } from '@/lib/customer-api';

/**
 * Members-only Featured Drops (backend /api/drops). The server decides access on every call:
 * guests, non-members and expired members get 404, so the storefront treats "no access" and
 * "does not exist" the same way (not-found page, nothing rendered).
 */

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

/** A drop is not available to this visitor (guest, non-member, expired, ended or unknown). */
export const isNoAccess = (error: unknown) =>
  error instanceof CustomerApiError && (error.status === 404 || error.status === 401);

export async function fetchDrops(): Promise<Drop[]> {
  const data = await customerRequest<{ drops: Drop[] }>('/api/drops', { cache: 'no-store' });
  return Array.isArray(data?.drops) ? data.drops : [];
}

export async function fetchDrop(slug: string): Promise<Drop> {
  const data = await customerRequest<{ product: Drop }>(`/api/drops/${encodeURIComponent(slug)}`, { cache: 'no-store' });
  return data.product;
}

export const dropImage = (drop: Pick<Drop, 'images'>) =>
  (drop.images.find((i) => Number(i.is_primary)) || drop.images[0])?.image_url || '';
