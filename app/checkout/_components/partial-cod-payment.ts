import { loadCheckoutScript } from '@/lib/razorpay-checkout';
import { ApiError, apiRequest } from './shared';

// Cash on delivery with an advance (partial COD).
//   1. POST /partial-cod/start   the server prices the bag and opens a Razorpay order for the advance only
//   2. Razorpay window           the customer pays the advance
//   3. POST /partial-cod/verify  the server checks the signature and only then creates the order
// Nothing is created if the window is closed or the payment fails, so "try again" simply starts over.

export type PlacedPartialOrder = {
  id: string;
  orderNumber: string;
  totalAmount: number;
  advanceAmount: number;
  balanceDue: number;
};

export type PartialCodResult =
  | { status: 'placed'; order: PlacedPartialOrder }
  | { status: 'dismissed' }
  | { status: 'failed'; message: string; code?: string }
  /** Paid, but the server could not finish yet: it will create the order (or refund) on its own. */
  | { status: 'pending'; message: string };

type StartInput = {
  addressId: string;
  shippingAddress: { name: string; phone: string; pincode: string; address: string; city: string; state: string };
  /** What the screen shows. Compared only; the server prices the order itself. */
  expectedTotal: number;
  idempotencyKey: string;
};

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  apiRequest(path, { method: 'POST', headers, body: JSON.stringify(body) });

/** Throws ApiError from /start (PRICE_CHANGED, OUT_OF_STOCK, ADDRESS_INVALID...) so the page can react. */
export async function payAdvanceAndPlaceOrder(
  input: StartInput,
  prefill?: { name?: string; contact?: string },
  onPhase?: (phase: 'opened' | 'verifying') => void
): Promise<PartialCodResult> {
  await loadCheckoutScript();

  const { payment } = await post(
    '/api/payments/partial-cod/start',
    { addressId: input.addressId, shippingAddress: input.shippingAddress, expectedTotal: input.expectedTotal },
    { 'Idempotency-Key': input.idempotencyKey }
  );

  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error('Payment window is unavailable.');

  return new Promise<PartialCodResult>((resolve) => {
    let settled = false;
    const settle = (result: PartialCodResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const reportFailure = () =>
      post('/api/payments/partial-cod/failed', { razorpay_order_id: payment.razorpayOrderId }).catch(() => undefined);

    const instance = new Razorpay({
      key: payment.keyId,
      amount: payment.amount,
      currency: payment.currency,
      order_id: payment.razorpayOrderId,
      name: 'KOVENIK',
      description: 'Advance for cash on delivery',
      prefill,
      theme: { color: '#4d7cff' },
      handler: (response) => {
        onPhase?.('verifying');
        // The server re-computes the signature; the browser result alone is never trusted.
        post('/api/payments/partial-cod/verify', {
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        })
          .then((data) => settle({ status: 'placed', order: data.order as PlacedPartialOrder }))
          .catch((error: unknown) => {
            if (error instanceof ApiError && error.code === 'ORDER_PENDING') {
              settle({ status: 'pending', message: error.message });
              return;
            }
            settle({
              status: 'failed',
              message: error instanceof Error && error.message ? error.message : 'The advance could not be verified.',
              code: error instanceof ApiError ? error.code : undefined,
            });
          });
      },
      modal: {
        ondismiss: () => {
          void reportFailure();
          settle({ status: 'dismissed' });
        },
      },
    });

    // A failed attempt keeps the window open so the customer can retry inside it.
    instance.on('payment.failed', () => {
      void reportFailure();
    });

    instance.open();
    onPhase?.('opened');
  });
}
