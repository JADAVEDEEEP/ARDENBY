// Delivery window. The SERVER decides (ArdenBy_Backend/utils/delivery-estimate.js, GET /api/delivery/estimate);
// the cart, checkout and order confirmation all show those dates. Nothing here computes a date.
import { apiUrl } from '@/lib/api-url';

export type DeliveryWindow = { minDate: string; maxDate: string };

export async function fetchDeliveryWindow(pincode?: string, signal?: AbortSignal): Promise<DeliveryWindow> {
  const query = pincode && /^[1-9]\d{5}$/.test(pincode) ? `?pincode=${pincode}` : '';
  const response = await fetch(apiUrl(`/api/delivery/estimate${query}`), { signal });
  if (!response.ok) throw new Error('Delivery estimate unavailable');
  const data = await response.json();
  if (!data?.minDate || !data?.maxDate) throw new Error('Delivery estimate unavailable');
  return { minDate: String(data.minDate), maxDate: String(data.maxDate) };
}

/** "Wed, 9 Dec" from an ISO date (yyyy-mm-dd), without timezone drift. */
export function formatDeliveryDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function deliveryRangeLabel(window: DeliveryWindow): string {
  return `${formatDeliveryDay(window.minDate)} to ${formatDeliveryDay(window.maxDate)}`;
}
