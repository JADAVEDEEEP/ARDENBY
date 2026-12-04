'use client';

import { useEffect, useMemo, useState } from 'react';

import { apiUrl } from '@/lib/api-url';

type Line = { productId: string; variantId: string };

/**
 * Units on hand per variant, from the public /api/cart/stock-check endpoint.
 * Display only: the server re-checks stock when the order is created.
 * Variants that could not be checked are simply absent from the result.
 */
export function useStockAvailability(lines: Line[]): Record<string, number> {
  const [available, setAvailable] = useState<Record<string, number>>({});

  // Stable signature so the check only re-runs when the set of variants changes.
  const signature = useMemo(
    () =>
      Array.from(new Set(lines.filter((l) => l.variantId).map((l) => `${l.productId}:${l.variantId}`)))
        .sort()
        .join('|'),
    [lines]
  );

  useEffect(() => {
    if (!signature) return;
    const controller = new AbortController();

    const items = signature
      .split('|')
      .slice(0, 50)
      .map((pair) => {
        const [product_id, variant_id] = pair.split(':');
        return { product_id, variant_id, quantity: 1 };
      });

    fetch(apiUrl('/api/cart/stock-check'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.items)) return;
        const next: Record<string, number> = {};
        for (const entry of data.items) {
          if (entry?.variant_id && Number.isFinite(Number(entry.available))) {
            next[String(entry.variant_id)] = Math.max(0, Number(entry.available));
          }
        }
        setAvailable(next);
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [signature]);

  return available;
}
