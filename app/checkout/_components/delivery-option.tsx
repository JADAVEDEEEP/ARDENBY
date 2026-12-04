'use client';

import { Truck } from 'lucide-react';
import { formatINR } from '@/lib/format';
import { useDeliveryWindow } from '@/hooks/use-delivery-window';
import type { Address } from './shared';

/**
 * The only delivery method today (Standard). Shown as a single pre-selected radio so the layout
 * is ready for more methods. The date range comes from lib/delivery-estimate (no courier API yet).
 */
export function DeliveryOption({ shipping, address }: { shipping: number; address: Address | null }) {
  const { label, loading } = useDeliveryWindow(address?.pincode);
  const where = address ? ` · to ${address.pincode}, ${address.city}` : '';
  return (
    <div className="ck-opt" data-on="true">
      <label className="ck-opt-label" style={{ alignItems: 'center' }}>
        <input type="radio" name="delivery" checked readOnly aria-describedby="delivery-eta" />
        <span className="ck-icobox" aria-hidden>
          <Truck />
        </span>
        <span className="ck-opt-body">
          <span className="ck-opt-title" style={{ display: 'block' }}>Standard delivery</span>
          <span id="delivery-eta" className="ck-opt-text" style={{ display: 'block' }}>
            {label ? `Arrives ${label}${where}` : loading ? 'Checking delivery dates…' : `Delivery date is confirmed once you order${where}`}
          </span>
        </span>
        <span className={shipping === 0 ? 'ck-pill-red' : 'ck-pill-dark'}>{shipping === 0 ? 'FREE' : formatINR(shipping)}</span>
      </label>
    </div>
  );
}
