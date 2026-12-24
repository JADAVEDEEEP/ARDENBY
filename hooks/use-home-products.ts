'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { catalogUrl } from '@/lib/api-url';
import { products as staticProducts } from '@/lib/data';
import {
  normalizeApiProduct,
  normalizeStaticProduct,
} from '@/lib/home-products';
import type { ApiProduct } from '@/lib/home-products';
import type { Product } from '@/types';

// Several components (home sections, nav mega menu) ask for the same list, so
// they share one in-flight request and a short-lived cache.
const CACHE_MS = 60_000;
let cached: { at: number; promise: Promise<Product[]> } | null = null;

// Last good feed, kept on the device so a return visit paints products instantly while the
// fresh list loads in the background (stale-while-revalidate). Always replaced by the live list.
const SNAPSHOT_KEY = 'kv_home_products_v1';
const SNAPSHOT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function readSnapshot(): Product[] | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const { at, items } = JSON.parse(raw) as { at: number; items: Product[] };
    if (!Array.isArray(items) || items.length === 0 || Date.now() - at > SNAPSHOT_MAX_AGE_MS) return null;
    return items;
  } catch {
    return null;
  }
}

function writeSnapshot(items: Product[]) {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ at: Date.now(), items }));
  } catch {
    // Storage full or blocked: the site just loads live as before.
  }
}

function fetchLiveProducts(): Promise<Product[]> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;

  const promise = (async () => {
    const response = await fetch(catalogUrl('/api/products?page=1&limit=100'));

    if (!response.ok) {
      throw new Error(`Products API failed with status ${response.status}`);
    }

    const data: unknown = await response.json();
    const payload = (data ?? {}) as {
      products?: ApiProduct[];
      data?: ApiProduct[];
    };

    const apiProducts: ApiProduct[] = Array.isArray(payload.products)
      ? payload.products
      : Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(data)
          ? (data as ApiProduct[])
          : [];

    return apiProducts
      .map((product) => normalizeApiProduct(product))
      .filter((product) => Boolean(product.id && product.slug && product.name));
  })();

  cached = { at: Date.now(), promise };
  // A failed request must not be cached.
  promise.catch(() => {
    if (cached?.promise === promise) cached = null;
  });

  return promise;
}

/** Product feed for the storefront. Only database products are ever returned:
 *  they are the only ones that can be added to a cart and bought.
 *  `staticHomeProducts` is exposed ONLY as decorative imagery for category tiles. */
export function useHomeProducts(initial: Product[] | null = null) {
  const staticHomeProducts = useMemo(
    () => staticProducts.map((p) => normalizeStaticProduct(p)),
    []
  );

  // Products read on the server (home page) paint in the first HTML; no browser request is needed then.
  const [products, setProducts] = useState<Product[]>(() => initial ?? []);
  const [loading, setLoading] = useState(() => !initial);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    if (attempt === 0 && initial && initial.length > 0) {
      // Share them with the other parts of the page (nav menu) and keep the device snapshot fresh.
      if (!cached || Date.now() - cached.at >= CACHE_MS) cached = { at: Date.now(), promise: Promise.resolve(initial) };
      writeSnapshot(initial);
      return;
    }

    const snapshot = attempt === 0 ? readSnapshot() : null;
    if (snapshot) {
      setProducts(snapshot);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError('');
    if (attempt > 0) cached = null;

    fetchLiveProducts()
      .then((live) => {
        if (!cancelled) {
          setProducts(live);
          if (live.length > 0) writeSnapshot(live);
        }
      })
      .catch((err) => {
        console.error('Home products API error:', err);
        if (!cancelled && !snapshot) {
          setProducts([]);
          setError('Products are temporarily unavailable. Please try again shortly.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial is only the first paint
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { products, staticHomeProducts, loading, error, retry };
}
