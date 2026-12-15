'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, MapPin, PackageCheck, ShoppingBag, Wallet } from 'lucide-react';
import { formatINR } from '@/lib/format';
import { TrackingTimeline } from '@/components/profile/order-ui';
import { apiRequest, unwrap } from './shared';
import type { CartItem } from '@/types';
import { cdnImage } from '@/lib/cdn-image';
import { PartialPaidBadge } from '@/components/orders/partial-paid-badge';

/** What the customer just ordered, captured before the bag is cleared. */
export type OrderSnapshot = {
  id: string | null;
  number: string | null;
  items: CartItem[];
  total: number;
  method: 'online' | 'cod' | 'cod_partial';
  /** Cash on delivery with advance: paid online now / still to pay on delivery. */
  advance?: number;
  balance?: number;
  address: { name: string; phone: string; address: string; city: string; state: string; pincode: string } | null;
};

type LiveOrder = { status: string; payment_status?: string; created_at: string; updated_at: string };

const POLL_MS = 15000;
const POLL_FOR_MS = 10 * 60 * 1000; // stop checking after 10 minutes; the orders page keeps tracking

/** Re-reads the order every 15s while the tab is visible. Never throws: a failed check keeps the last good status. */
function useLiveOrder(id: string | null) {
  const [order, setOrder] = useState<LiveOrder | null>(null);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [live, setLive] = useState(Boolean(id));
  const started = useRef(Date.now());

  useEffect(() => {
    if (!id) return;
    let stopped = false;
    const check = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const data = await apiRequest(`/api/orders/${encodeURIComponent(id)}`);
        const next = (unwrap<LiveOrder>(data, ['order', 'data']) ?? data?.order) as LiveOrder | undefined;
        if (!stopped && next?.status) {
          setOrder(next);
          setCheckedAt(Date.now());
        }
      } catch {
        /* keep showing the last known status */
      }
      if (Date.now() - started.current > POLL_FOR_MS) {
        setLive(false);
        stopped = true;
        window.clearInterval(timer);
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [id]);

  return { order, checkedAt, live };
}

function useAgo(ts: number | null) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 10000);
    return () => window.clearInterval(t);
  }, []);
  if (!ts) return 'Checking…';
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  return s < 15 ? 'Updated just now' : s < 60 ? `Updated ${s}s ago` : `Updated ${Math.round(s / 60)} min ago`;
}

function CopyNumber({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="ck-done-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          window.setTimeout(() => setDone(false), 1800);
        } catch {
          /* clipboard blocked: the number is still visible */
        }
      }}
      aria-label={`Copy order number ${value}`}
    >
      <span>{value}</span>
      {done ? <Check className="ck-ico-s ck-green" aria-hidden /> : <Copy className="ck-ico-s" aria-hidden />}
      <span className="sr-only" role="status">{done ? 'Copied' : ''}</span>
    </button>
  );
}

export function OrderConfirmation({ snapshot, eta }: { snapshot: OrderSnapshot; eta?: string }) {
  const { order, checkedAt, live } = useLiveOrder(snapshot.id);
  const ago = useAgo(checkedAt);
  const partial = snapshot.method === 'cod_partial' && snapshot.advance != null && snapshot.balance != null;
  const cod = snapshot.method === 'cod' || partial;
  const now = new Date().toISOString();
  const status = order?.status || 'Ordered';
  const paid = String(order?.payment_status || '').toLowerCase() === 'paid';
  const a = snapshot.address;
  const count = snapshot.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="ck-done">
      <div className="ck-done-hero">
        <svg className="ck-done-check" viewBox="0 0 52 52" aria-hidden="true">
          <circle className="ck-done-circle" cx="26" cy="26" r="24" fill="none" />
          <path className="ck-done-tick" fill="none" d="M15 27l8 8 14-16" />
        </svg>
        <h1 className="ck-h1">Thank you, your order is placed</h1>
        {partial && (
          <p className="ck-done-advance" role="status">
            <span className="ck-done-placed">Order placed</span>
            <span aria-hidden>·</span>
            <span>
              Advance paid <strong className="ck-green">{formatINR(snapshot.advance!)}</strong> · Pay{' '}
              <strong style={{ color: 'var(--ck-black)' }}>{formatINR(snapshot.balance!)}</strong> on delivery
            </span>
          </p>
        )}
        <p className="ck-done-sub">
          {partial
            ? `Keep ${formatINR(snapshot.balance!)} ready for the courier.`
            : cod
              ? 'Pay the courier when it arrives.'
              : 'Payment received.'}{' '}
          We&apos;ve started getting it ready.
          {eta && <> Estimated delivery <strong>{eta}</strong>.</>}
        </p>
        {snapshot.number && <CopyNumber value={snapshot.number} />}
      </div>

      <div className="ck-done-grid">
        <section className="ck-card" aria-labelledby="done-status">
          <header className="ck-card-head">
            <h2 id="done-status" className="ck-h">Order status</h2>
            {snapshot.id && (
              <span className="ck-live" data-live={live}>
                <span className="ck-live-dot" aria-hidden />
                {live ? 'Live' : 'Paused'} · {ago}
              </span>
            )}
          </header>
          <div className="ck-done-track" aria-live="polite">
            <TrackingTimeline order={{ status, created_at: order?.created_at || now, updated_at: order?.updated_at || now } as never} />
          </div>
          <p className="ck-done-note">
            <PackageCheck className="ck-ico-s" aria-hidden />
            We&apos;ll email you at every step. You can also follow it from My Orders.
          </p>
        </section>

        <section className="ck-card" aria-labelledby="done-summary">
          <header className="ck-card-head">
            <h2 id="done-summary" className="ck-h">Order details</h2>
            <span className="ck-sum-count">{count} {count === 1 ? 'item' : 'items'}</span>
          </header>

          <ul className="ck-items" style={{ marginTop: 0 }}>
            {snapshot.items.map((item) => (
              <li key={`${item.productId}-${item.size}-${item.color}`} className="ck-item" style={{ gridTemplateColumns: '48px minmax(0,1fr) auto' }}>
                <span className="ck-thumb" style={{ width: 48, height: 60 }}>
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img loading="lazy" decoding="async" src={cdnImage(item.image, 160)} alt="" />
                  ) : (
                    <ShoppingBag className="ck-ico-s" aria-hidden />
                  )}
                </span>
                <div style={{ minWidth: 0 }}>
                  <p className="ck-item-name">{item.name}</p>
                  <p className="ck-item-meta">{[item.size, item.color && String(item.color), `Qty ${item.quantity}`].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="ck-item-price"><b>{formatINR(item.price * item.quantity)}</b></div>
              </li>
            ))}
          </ul>

          <dl className="ck-done-facts">
            <div>
              <dt><Wallet className="ck-ico-s" aria-hidden /> Payment</dt>
              <dd>
                {partial ? 'Cash on delivery with advance' : cod ? 'Cash on delivery' : 'Paid online (Razorpay)'}
                {paid && <span className="ck-pill ck-pill-default" style={{ marginLeft: 8 }}>Paid</span>}
                {partial && !paid && (
                  <span style={{ display: 'block', marginTop: 8 }}>
                    <PartialPaidBadge paid={snapshot.advance!} due={snapshot.balance!} />
                  </span>
                )}
              </dd>
            </div>
            {a && (
              <div>
                <dt><MapPin className="ck-ico-s" aria-hidden /> Delivering to</dt>
                <dd>
                  {a.name}
                  <br />
                  {a.address}, {a.city}, {a.state} {a.pincode}
                </dd>
              </div>
            )}
            {partial && (
              <div>
                <dt>Order total</dt>
                <dd>{formatINR(snapshot.total)}</dd>
              </div>
            )}
            <div className="ck-done-total">
              <dt>{cod ? 'To pay on delivery' : 'Total paid'}</dt>
              <dd>{formatINR(partial ? snapshot.balance! : snapshot.total)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="ck-done-actions">
        <Link href={snapshot.id ? `/orders/${snapshot.id}` : '/orders'} className="ck-cta">
          Track order <ArrowRight className="ck-ico-s" aria-hidden />
        </Link>
        <Link href="/shop" className="ck-ghost" style={{ minHeight: 48 }}>
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
