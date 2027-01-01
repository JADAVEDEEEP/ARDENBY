import { NextRequest, NextResponse } from 'next/server';

/**
 * Public catalogue, served from Vercel's CDN.
 *
 * The backend runs in Oregon (USA) and the database in Singapore, so every direct call from India
 * crosses the ocean twice (0.4s warm, 2s+ uncached, 25s+ if Render was asleep). These read-only,
 * no-login GETs go through here instead: Vercel's edge near the shopper keeps a copy and answers at
 * once, and refreshes it from Render in the background (stale-while-revalidate), so a slow or
 * sleeping backend never holds up the page.
 *
 * Only the paths below are allowed. Anything personal (cart, orders, member prices, login)
 * still goes straight to the backend. Cart and checkout re-price and re-check stock on the server,
 * so a catalogue copy that is up to a minute old can never change what anyone pays.
 */

const BACKEND = (
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_PRODUCTION_API_URL ||
  'https://ardernby-backend.onrender.com'
).replace(/\/+$/, '');

// Fresh for 60s (the backend's own cache is 120s); after that a stale copy is served instantly for
// up to a day while one background request refreshes it.
const CATALOGUE_CACHE = 'public, s-maxage=60, stale-while-revalidate=86400';
// Drops end and sell out: fresh for 30s, and a stale copy is never older than an hour.
const DROPS_CACHE = 'public, s-maxage=30, stale-while-revalidate=3600';

const ALLOWED: RegExp[] = [
  /^products$/,
  /^products\/[A-Za-z0-9._~%-]+$/, // one product by slug
  /^drops$/,
  /^drops\/[A-Za-z0-9._~%-]+$/, // one live drop by slug
  /^categories$/,
  /^banners$/,
  /^membership\/plans$/,
  /^membership\/preview-pricing$/,
];

export const dynamic = 'force-dynamic'; // caching is done by the CDN headers, not the Next data cache

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = ((await params).path || []).map(encodeURIComponent).join('/');
  if (!ALLOWED.some((re) => re.test(path))) {
    return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });
  }

  const target = `${BACKEND}/api/${path}${req.nextUrl.search}`;
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(45_000), // a cold Render start can take ~25s
    });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Service temporarily unavailable' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const cache = path.startsWith('drops') ? DROPS_CACHE : CATALOGUE_CACHE;
  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      // Only successful answers are kept; errors are never cached.
      'Cache-Control': upstream.ok ? cache.replace('public,', 'public, max-age=0,') : 'no-store',
      // Vercel's own CDN header: honoured by its edge even when Next.js rewrites Cache-Control.
      ...(upstream.ok
        ? {
            'CDN-Cache-Control': cache,
            'Vercel-CDN-Cache-Control': cache,
          }
        : {}),
    },
  });
}
