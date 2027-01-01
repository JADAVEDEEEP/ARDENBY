const LOCAL_API_URL =
  process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:5000';

const PRODUCTION_API_URL =
  process.env.NEXT_PUBLIC_PRODUCTION_API_URL ||
  'https://ardernby-backend.onrender.com';

const isLocalBrowser =
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1', '0.0.0.0'].includes(window.location.hostname);

const configuredApiUrl =
  isLocalBrowser
    ? LOCAL_API_URL
    : process.env.NEXT_PUBLIC_API_URL ||
      (process.env.NODE_ENV === 'production'
        ? PRODUCTION_API_URL
        : LOCAL_API_URL);

export const API_URL = configuredApiUrl.replace(/\/+$/, '');

export function apiUrl(path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  return `${API_URL}${normalizedPath}`;
}

/**
 * Public, no-login catalogue GETs (products, drops, categories, banners, membership plans/preview prices).
 * On the live site these go through the site's own CDN cache (/api/cdn/..., see app/api/cdn) so they
 * answer from near the shopper instead of the far-away backend. Locally they hit the backend as before.
 */
export function catalogUrl(path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const useCdn =
    !isLocalBrowser &&
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PUBLIC_DISABLE_CDN_CACHE !== '1' &&
    normalizedPath.startsWith('/api/');
  // Server-side calls need an absolute URL, so the CDN path is for the browser only.
  return useCdn && typeof window !== 'undefined'
    ? `/api/cdn/${normalizedPath.slice('/api/'.length)}`
    : apiUrl(normalizedPath);
}
