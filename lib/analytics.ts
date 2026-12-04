// Checkout analytics. One tiny dispatcher so the page never talks to a vendor directly.
// Sends to window.dataLayer (Google Tag Manager), window.gtag (GA4) if present, and always fires a DOM event
// (`kovenik:analytics`) so any other tool can listen. Never sends names, phone numbers, addresses or e-mails.

export type CheckoutEvent =
  | 'checkout_started'
  | 'address_selected'
  | 'payment_initiated'
  | 'payment_failed'
  | 'order_placed';

type Props = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function track(event: CheckoutEvent, props: Props = {}): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = { event, ...props };
    window.dataLayer?.push(payload);
    window.gtag?.('event', event, props);
    window.dispatchEvent(new CustomEvent('kovenik:analytics', { detail: payload }));
    if (process.env.NODE_ENV !== 'production') console.debug('[analytics]', payload);
  } catch {
    // Analytics must never affect checkout.
  }
}
