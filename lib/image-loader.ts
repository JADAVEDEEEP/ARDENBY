import { headroomSteps } from './photo-headroom';

// Global next/image loader. Product photos are 1-2 MB PNGs on Cloudinary; this asks Cloudinary
// for an auto-format (WebP/AVIF), auto-quality copy sized to the slot instead. Free, no Vercel
// image-optimisation quota used.
//
// Local /public files cannot be resized here, so they are returned as-is with a `?w=` hint. The query is
// ignored by the static file server; it only tells next/image that the loader honours the requested width
// (without it, dev logs a "loader does not implement width" warning for every local image).
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  const marker = '/image/upload/';
  if (typeof src === 'string' && src.includes('res.cloudinary.com') && src.includes(marker)) {
    const [head, tail] = src.split(marker);
    // Skip if a transformation is already present.
    if (/^(?:[a-z]{1,3}_[^/]+,?)+\//.test(tail)) return src;
    return `${head}${marker}${headroomSteps(tail)}f_auto,q_${quality || 'auto'},w_${width},c_limit/${tail}`;
  }
  if (typeof src === 'string' && src.startsWith('/') && !src.includes('?')) return `${src}?w=${width}`;
  return src;
}
