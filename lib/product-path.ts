import { apiUrl, catalogUrl } from '@/lib/api-url';

/** Featured Drop slugs always end in -drop-<8 character id> (backend drop.service.js). */
export const isDropSlug = (slug: string) => /-drop-[a-z0-9]{8}$/.test(slug);

/** The product's page: drops live under /drops, everything else under /product. */
export const productPath = (slug: string) => `/${isDropSlug(slug) ? 'drops' : 'product'}/${encodeURIComponent(slug)}`;

/**
 * The product's API URL; both answer { product }. /api/products answers 404 for a drop, and the
 * CDN route behind catalogUrl does not serve drops, so those go straight to the backend.
 */
export const productApiUrl = (slug: string) =>
  isDropSlug(slug)
    ? apiUrl(`/api/drops/${encodeURIComponent(slug)}`)
    : catalogUrl(`/api/products/${encodeURIComponent(slug)}`);
