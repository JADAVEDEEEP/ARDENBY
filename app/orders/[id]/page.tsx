'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CreditCard, Loader2, MapPin, Package, Phone } from 'lucide-react';
import { apiUrl } from '@/lib/api-url';
import { formatINR } from '@/lib/format';
import { CustomerAuthGate } from '@/components/auth/customer-auth-gate';
import { CancelSection } from '@/components/orders/cancel-order';
import { ReturnSection } from '@/components/orders/return-request';
import { PartialPaidBadge } from '@/components/orders/partial-paid-badge';
import { isCodMethod, isPartialCodMethod, isPartialPaid } from '@/lib/partial-cod';
import { OrderStatusChip, Thumb, TrackingTimeline, trackIndex } from '@/components/profile/order-ui';

type OrderItem = {
  id: string;
  product_name: string;
  product_image?: string | null;
  size: string;
  color: string;
  quantity: number;
  unit_price: number | string;
  unit_mrp: number | string;
  /** Units of this line cancelled / in a return (0 when none). */
  cancelled_quantity?: number;
  returned_quantity?: number;
};

type OrderDetail = {
  id: string;
  order_number: string;
  status: string;
  payment_method: string;
  payment_status: string;
  subtotal: number | string;
  shipping_amount: number | string;
  discount_amount: number | string;
  tax_amount: number | string;
  /** GST already inside the prices (inclusive mode); older orders had it added on top. */
  tax_included?: boolean;
  cod_fee?: number | string;
  cod_fee_tax?: number | string;
  total_amount: number | string;
  /** Cash on delivery with advance (cod_partial): paid online / still due in cash. */
  advance_amount?: number | string;
  balance_due?: number | string;
  coupon_code?: string | null;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  shipping_city: string;
  shipping_state: string;
  shipping_pincode: string;
  created_at: string;
  items: OrderItem[];
};

const PANEL = 'border border-[#E5E5E5] bg-white p-5 sm:p-6';
const LABEL = 'text-[13px] font-semibold uppercase tracking-[0.12em] text-[#6B6B6B]';

function OrderDetailPageView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      const token = localStorage.getItem('ardenby_token');

      if (!token) {
        router.replace('/profile');
        return;
      }

      try {
        const response = await fetch(apiUrl(`/api/orders/${encodeURIComponent(id)}`), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
          // Expired / revoked session: sign out so the page asks to sign in again.
          localStorage.removeItem('ardenby_token');
          window.dispatchEvent(new Event('ardenby-auth-changed'));
          return;
        }

        if (!response.ok) {
          throw new Error(data?.message || 'Unable to load this order.');
        }

        if (!isCancelled()) setOrder(data.order);
      } catch (err) {
        if (!isCancelled()) {
          setError(err instanceof Error ? err.message : 'Unable to load this order.');
        }
      } finally {
        if (!isCancelled()) setLoading(false);
      }
    },
    [id, router]
  );

  useEffect(() => {
    let cancelled = false;
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  // Either form of cash on delivery: a return is then refunded to the customer's UPI ID.
  const isCod = order ? isCodMethod(order.payment_method) : false;
  const isPartial = order ? isPartialCodMethod(order.payment_method) : false;
  const partialOpen = order ? isPartial && isPartialPaid(order.payment_status) : false;
  const cancelled = order ? ['cancelled', 'canceled'].includes(String(order.status).toLowerCase()) : false;
  const units = order ? order.items.reduce((n, it) => n + Number(it.quantity || 0), 0) : 0;
  const tracking = order ? trackIndex(order.status) >= 0 : false;
  const row = 'flex justify-between gap-4 text-[16px]';

  // "Track order" from the list links to #tracking; the section only exists once the order has loaded.
  useEffect(() => {
    if (order && window.location.hash === '#tracking') {
      document.getElementById('tracking')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [order]);

  return (
    <main className="min-h-screen bg-white px-4 pb-20 pt-8 text-[#0A0A0A] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/profile?section=orders"
          className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-semibold uppercase tracking-[0.12em] text-[#6B6B6B] transition-colors hover:text-ds-signal"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to my orders
        </Link>

        {loading && (
          <div className="flex justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-ds-signal" />
          </div>
        )}

        {!loading && error && (
          <div className={`${PANEL} mt-8 text-center`}>
            <Package className="mx-auto h-8 w-8 text-ds-signal" strokeWidth={1.4} />
            <p className="mt-4 text-[16px] text-[#6B6B6B]">{error}</p>
            <Link href="/profile?section=orders" className="kv-btn-ghost mt-6">
              View my orders
            </Link>
          </div>
        )}

        {order && (
          <div className="mt-4">
            <header className="flex flex-col gap-4 border-b border-[#E5E5E5] pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className={LABEL}>Order</p>
                <h1 className="mt-1 break-all">#{order.order_number}</h1>
                <p className="mt-2 text-[15px] text-[#6B6B6B]">
                  Placed on{' '}
                  {new Date(order.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  {' · '}
                  {units} {units === 1 ? 'item' : 'items'}
                </p>
              </div>
              <OrderStatusChip status={order.status} />
            </header>

            <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
              {/* left: tracking, actions, items */}
              <div className="space-y-6">
                {tracking && (
                  <section id="tracking" className={`${PANEL} scroll-mt-24`} aria-label="Order tracking">
                    <p className={`${LABEL} mb-6`}>Order tracking</p>
                    <TrackingTimeline order={order} />
                  </section>
                )}

                {['packed', 'shipped', 'delivered'].includes(String(order.status).toLowerCase()) && (
                  <p role="status" className={`${PANEL} text-[15px] leading-6 text-[#6B6B6B]`}>
                    This order has moved beyond the processing stage, so it can no longer be cancelled.
                  </p>
                )}

                <Link href={`/orders/${order.id}/invoice`} className="kv-btn-ghost">
                  View GST invoice
                </Link>

                {/* Cancel / return: buttons, forms and status all live here. */}
                <CancelSection orderId={order.id} onChanged={() => load()} />
                <ReturnSection orderId={order.id} isCod={isCod} onChanged={() => load()} />

                <section className={PANEL} aria-label="Items">
                  <p className={LABEL}>Items in this order</p>
                  <ul className="mt-4 divide-y divide-[#E5E5E5]">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                        <Thumb src={item.product_image} alt={item.product_name} size={80} />
                        <div className="min-w-0 flex-1">
                          <p className="text-[16px] font-bold leading-5">{item.product_name}</p>
                          <p className="mt-1 text-[15px] text-[#6B6B6B]">
                            {[item.size && `Size ${item.size}`, item.color, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}
                          </p>
                          <p className="mt-1 text-[15px] tabular-nums text-[#6B6B6B]">{formatINR(Number(item.unit_price))} each</p>
                          {(item.cancelled_quantity ?? 0) > 0 && (
                            <p className="mt-1 text-[14px] font-semibold text-ds-signal">{item.cancelled_quantity} cancelled</p>
                          )}
                          {(item.returned_quantity ?? 0) > 0 && (
                            <p className="mt-1 text-[14px] font-semibold text-[#8A540C]">{item.returned_quantity} in a return</p>
                          )}
                        </div>
                        <p className="shrink-0 text-[16px] font-bold tabular-nums">{formatINR(Number(item.unit_price) * item.quantity)}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* right: summary, delivery, payment */}
              <aside className="space-y-6 lg:sticky lg:top-24">
                <section className={PANEL} aria-label="Order summary">
                  <p className={LABEL}>Order summary</p>
                  <dl className="mt-4 space-y-3">
                    <div className={row}>
                      <dt className="text-[#6B6B6B]">Subtotal</dt>
                      <dd className="tabular-nums">{formatINR(Number(order.subtotal))}</dd>
                    </div>
                    {Number(order.discount_amount) > 0 && (
                      <div className={row}>
                        <dt className="text-[#6B6B6B]">Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</dt>
                        <dd className="tabular-nums text-ds-signal">−{formatINR(Number(order.discount_amount))}</dd>
                      </div>
                    )}
                    <div className={row}>
                      <dt className="text-[#6B6B6B]">Shipping</dt>
                      <dd className="tabular-nums">
                        {Number(order.shipping_amount) === 0 ? 'FREE' : formatINR(Number(order.shipping_amount))}
                      </dd>
                    </div>
                    <div className={row}>
                      <dt className="text-[#6B6B6B]">{order.tax_included ? 'GST (included in prices)' : 'GST'}</dt>
                      <dd className="tabular-nums">{formatINR(Number(order.tax_amount))}</dd>
                    </div>
                    {Number(order.cod_fee) > 0 && (
                      <div className={row}>
                        <dt className="text-[#6B6B6B]">COD handling fee (incl. GST)</dt>
                        <dd className="tabular-nums">{formatINR(Number(order.cod_fee) + Number(order.cod_fee_tax || 0))}</dd>
                      </div>
                    )}
                    <div className={`${row} border-t border-[#E5E5E5] pt-3 text-[18px] font-bold`}>
                      <dt>Total</dt>
                      <dd className="tabular-nums">{formatINR(Number(order.total_amount))}</dd>
                    </div>
                    {isPartial && Number(order.advance_amount) > 0 && (
                      <>
                        <div className={row}>
                          <dt className="text-[#6B6B6B]">Advance paid online</dt>
                          <dd className="tabular-nums">{formatINR(Number(order.advance_amount))}</dd>
                        </div>
                        <div className={`${row} font-semibold`}>
                          <dt>{partialOpen ? 'To pay on delivery' : 'Balance on delivery'}</dt>
                          <dd className="tabular-nums">{formatINR(Number(order.balance_due || 0))}</dd>
                        </div>
                      </>
                    )}
                  </dl>
                </section>

                <section className={PANEL} aria-label="Delivery address">
                  <p className={`${LABEL} flex items-center gap-2`}>
                    <MapPin className="h-4 w-4" aria-hidden /> Delivery address
                  </p>
                  <p className="mt-4 text-[16px] leading-6 text-[#6B6B6B]">
                    <span className="font-bold text-[#0A0A0A]">{order.shipping_name}</span>
                    <br />
                    {order.shipping_address}
                    <br />
                    {[order.shipping_city, order.shipping_state].filter(Boolean).join(', ')} {order.shipping_pincode}
                  </p>
                  {order.shipping_phone && (
                    <p className="mt-2 flex items-center gap-2 text-[16px] text-[#6B6B6B]">
                      <Phone className="h-4 w-4" aria-hidden /> {order.shipping_phone}
                    </p>
                  )}
                </section>

                <section className={PANEL} aria-label="Payment">
                  <p className={`${LABEL} flex items-center gap-2`}>
                    <CreditCard className="h-4 w-4" aria-hidden /> Payment
                  </p>
                  <dl className="mt-4 space-y-3">
                    <div className={row}>
                      <dt className="text-[#6B6B6B]">Method</dt>
                      <dd className="font-semibold">
                        {isPartial ? 'Cash on Delivery with advance' : isCod ? 'Cash on Delivery' : 'Online (Razorpay)'}
                      </dd>
                    </div>
                    <div className={row}>
                      <dt className="text-[#6B6B6B]">Status</dt>
                      <dd className="font-semibold">{cancelled ? 'Cancelled' : partialOpen ? 'Partial Paid' : order.payment_status}</dd>
                    </div>
                  </dl>
                  {partialOpen && !cancelled && (
                    <PartialPaidBadge
                      className="mt-4"
                      paid={Number(order.advance_amount || 0)}
                      due={Number(order.balance_due || 0)}
                    />
                  )}
                </section>
              </aside>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

// Customer-only page: signed-out visitors are asked to sign in and brought back here.
export default function OrderDetailPage() {
  return (
    <CustomerAuthGate title="Sign in to view your order">
      <OrderDetailPageView />
    </CustomerAuthGate>
  );
}
