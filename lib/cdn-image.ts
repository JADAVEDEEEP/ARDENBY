import { headroomSteps } from './photo-headroom';

// For plain <img> tags (where next/image's loader does not run): asks Cloudinary for an auto-format
// (WebP/AVIF), auto-quality copy no wider than `width`, instead of the 1-2 MB original PNG.
// Non-Cloudinary URLs (local files, blob: previews, Google avatars) are returned unchanged.
export function cdnImage(src: string | null | undefined, width: number): string {
  if (!src) return src ?? '';
  const marker = '/image/upload/';
  if (!src.includes('res.cloudinary.com') || !src.includes(marker)) return src;
  const [head, tail] = src.split(marker);
  // Already transformed: leave it alone.
  if (/^(?:[a-z]{1,3}_[^/]+,?)+\//.test(tail)) return src;
  return `${head}${marker}${headroomSteps(tail)}f_auto,q_auto,w_${Math.round(width)},c_limit/${tail}`;
}
