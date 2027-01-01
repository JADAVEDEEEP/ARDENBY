'use client';

import { useEffect } from 'react';

import { apiUrl } from '@/lib/api-url';

/**
 * Pages come from the CDN, so a shopper can browse while the free-plan API server is asleep and then wait ~25s
 * on the first "Add to bag". One small request on arrival starts it up in the background. Never blocks or fails a page.
 */
export function WakeApi() {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch(apiUrl('/api/health'), { cache: 'no-store', priority: 'low' } as RequestInit).catch(() => undefined);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
