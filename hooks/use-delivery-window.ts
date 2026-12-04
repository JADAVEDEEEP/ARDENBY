'use client';

import { useEffect, useState } from 'react';
import { deliveryRangeLabel, fetchDeliveryWindow } from '@/lib/delivery-estimate';

/** The server's delivery window as text ("Wed, 9 Dec to Fri, 11 Dec"); null while loading or if unavailable. */
export function useDeliveryWindow(pincode?: string | null): { label: string | null; loading: boolean } {
  const [label, setLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchDeliveryWindow(pincode || undefined, controller.signal)
      .then((window) => setLabel(deliveryRangeLabel(window)))
      .catch(() => {
        if (!controller.signal.aborted) setLabel(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [pincode]);

  return { label, loading };
}
