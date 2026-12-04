'use client';

import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, ShieldCheck } from 'lucide-react';
import { formatINR } from '@/lib/format';
import type { Phase } from './shared';

// Live feedback for the async order / payment steps. Hidden while idle.
export function StatusPanel({
  phase,
  message,
  orderNumber,
  onRetry,
  onReset,
  retryLabel,
}: {
  phase: Phase;
  message: string;
  orderNumber: string | null;
  onRetry: () => void;
  onReset?: () => void;
  retryLabel: string;
}) {
  if (phase === 'idle' || phase === 'confirmed') return null;

  const failed = phase === 'failed';

  const copy: Record<string, { title: string; body: string }> = {
    creating: { title: 'Creating your order', body: 'Reserving stock and pricing your bag on the server.' },
    opening: { title: 'Opening Razorpay', body: 'Preparing the secure payment window. Button is locked.' },
    awaiting: {
      title: 'Complete payment in Razorpay',
      body: 'Finish the payment in the secure window. Closing it keeps your cart safe.',
    },
    verifying: { title: 'Verifying payment', body: 'Checking the payment signature with our server.' },
  };

  return (
    <section
      role={failed ? 'alert' : 'status'}
      aria-live="polite"
      className={`ck-panel overflow-hidden p-4 sm:p-6 ${failed ? 'border-[#E5E5E5]' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-4">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
            failed ? 'border border-[#2A2A2A] text-[#0A0A0A]' : 'border border-[#E5E5E5] text-[#2A2A2A]'
          }`}
        >
          {failed ? (
            <AlertCircle className="h-5 w-5" />
          ) : phase === 'verifying' ? (
            <ShieldCheck className="h-5 w-5" />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-[#0A0A0A]">
            {failed ? 'Something went wrong' : copy[phase]?.title}
            {orderNumber && !failed && (
              <span className="ml-2 text-[13px] font-semibold text-[#6B6B6B]">{orderNumber}</span>
            )}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-[#2A2A2A] sm:text-sm">
            {failed ? message : copy[phase]?.body}
          </p>
          {!failed && (
            <span className="ck-track mt-4 block">
              <span
                className="ck-fill"
                style={{
                  width:
                    phase === 'creating' ? '25%' : phase === 'opening' ? '50%' : phase === 'awaiting' ? '70%' : '90%',
                }}
              />
            </span>
          )}
        </div>

        {failed && (
          <div className="flex w-full gap-2 sm:w-auto">
            <button type="button" onClick={onRetry} className="ck-ghost flex-1 sm:flex-none">
              <RotateCcw className="h-3.5 w-3.5" /> {retryLabel}
            </button>
            {onReset && (
              <button type="button" onClick={onReset} className="ck-ghost flex-1 sm:flex-none">
                Dismiss
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export function ConfirmedCard({ orderNumber }: { orderNumber: string | null }) {
  return (
    <div className="flex flex-col items-center text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full ck-ico">
        <CheckCircle2 className="h-8 w-8" />
      </span>
      <p className="mt-6 text-[13px] font-medium tracking-[0.14em] text-[#6B6B6B]">ORDER CONFIRMATION</p>
      <h1 className="ck-heading mt-2 text-3xl sm:text-4xl">Order placed</h1>
      {orderNumber && (
        <p className="mt-4 text-sm font-medium tracking-wider text-[#2A2A2A]">{orderNumber}</p>
      )}
    </div>
  );
}

export type ChangeNoticeData = {
  kind: 'PRICE_CHANGED' | 'OUT_OF_STOCK' | string;
  message: string;
  currentTotal?: number;
  items?: { name: string; size?: string; color?: string; requested?: number; available?: number }[];
};

/** Price or stock moved while the customer was checking out. Nothing was ordered; this says what changed. */
export function ChangeNotice({ notice, onDismiss }: { notice: ChangeNoticeData; onDismiss: () => void }) {
  const priceChanged = notice.kind === 'PRICE_CHANGED';
  return (
    <section role="alert" aria-live="assertive" className="ck-panel ck-notice">
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full ck-ico">
          <AlertCircle className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold text-[#0A0A0A]">
            {priceChanged ? 'Your total changed' : 'Some items need your attention'}
          </p>
          <p className="mt-1 text-[14px] leading-6 text-[#2A2A2A]">{notice.message}</p>
          {priceChanged && notice.currentTotal != null && (
            <p className="mt-2 text-[15px] font-bold text-[#0A0A0A]">New total: {formatINR(notice.currentTotal)}</p>
          )}
          {notice.items && notice.items.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-[14px] text-[#2A2A2A]">
              {notice.items.map((item) => (
                <li key={`${item.name}-${item.size}-${item.color}`}>
                  {item.name} ({[item.size, item.color].filter(Boolean).join(' / ')}): you asked for {item.requested}, {item.available ?? 0} left
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          {!priceChanged && (
            <Link href="/cart" className="ck-ghost flex-1 sm:flex-none">
              Update bag
            </Link>
          )}
          <button type="button" onClick={onDismiss} className="ck-ghost flex-1 sm:flex-none">
            {priceChanged ? 'Got it' : 'Dismiss'}
          </button>
        </div>
      </div>
    </section>
  );
}
