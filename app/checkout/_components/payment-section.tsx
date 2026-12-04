'use client';

import { Banknote, CreditCard, Landmark, QrCode, Wallet } from 'lucide-react';
import type { PaymentId } from './shared';
import { COD_FEE, COD_MAX_ORDER_VALUE } from '@/lib/pricing';
import { formatINR } from '@/lib/format';

const CATEGORIES = [
  { label: 'UPI', Icon: QrCode },
  { label: 'Cards', Icon: CreditCard },
  { label: 'Net banking', Icon: Landmark },
  { label: 'Wallets', Icon: Wallet },
] as const;

export function PaymentSection({
  value,
  onChange,
  disabled,
  codAvailable = true,
  goodsValue,
}: {
  value: PaymentId;
  onChange: (v: PaymentId) => void;
  disabled?: boolean;
  /** False when the goods value is over the COD limit (the server refuses it too). */
  codAvailable?: boolean;
  /** Goods value after any coupon; used to say WHY cash on delivery is unavailable. */
  goodsValue?: number;
}) {
  const online = value === 'online';
  const cod = value === 'cod' && codAvailable;

  return (
    <>
      <div role="radiogroup" aria-label="Payment method" style={{ display: 'grid', gap: 16 }}>
        <div className="ck-opt" data-on={online} data-disabled={disabled || undefined}>
          <label className="ck-opt-label" style={{ alignItems: 'center' }}>
            <input
              type="radio"
              name="payment"
              value="online"
              checked={online}
              disabled={disabled}
              onChange={() => onChange('online')}
            />
            <span className="ck-icobox" aria-hidden>
              <CreditCard />
            </span>
            <span className="ck-opt-body">
              <span className="ck-opt-title" style={{ display: 'block' }}>Pay online</span>
              <span className="ck-opt-text" style={{ display: 'block' }}>UPI, cards, net banking and wallets</span>
            </span>
          </label>
        </div>

        <div className="ck-opt" data-on={cod} data-disabled={disabled || !codAvailable || undefined}>
          <label className="ck-opt-label" style={{ alignItems: 'center' }}>
            <input
              type="radio"
              name="payment"
              value="cod"
              checked={cod}
              disabled={disabled || !codAvailable}
              onChange={() => onChange('cod')}
              aria-describedby="cod-note"
            />
            <span className="ck-icobox" aria-hidden>
              <Banknote />
            </span>
            <span className="ck-opt-body">
              <span className="ck-opt-title" style={{ display: 'block' }}>Cash on delivery</span>
              <span id="cod-note" className="ck-opt-text" style={{ display: 'block' }}>
                {codAvailable
                  ? `Pay the courier when your order arrives · ${formatINR(COD_FEE)} handling fee + GST`
                  : goodsValue != null
                    ? `Unavailable: your order (${formatINR(goodsValue)}) is above the ${formatINR(COD_MAX_ORDER_VALUE)} COD limit. Please pay online.`
                    : `Available on orders up to ${formatINR(COD_MAX_ORDER_VALUE)}`}
              </span>
            </span>
            {!codAvailable && <span className="ck-pill-line">Unavailable</span>}
          </label>
        </div>
      </div>

      <ul className="ck-cats" aria-label="Payment methods you can use in Razorpay">
        {CATEGORIES.map(({ label, Icon }) => (
          <li key={label} className="ck-cat">
            <span className="ck-cat-ico" aria-hidden>
              <Icon />
            </span>
            {label}
          </li>
        ))}
      </ul>

      <p className="ck-note">
        Razorpay opens in a secure window where you choose UPI, card, net banking or a wallet. Nothing is charged until you
        confirm there.
      </p>
    </>
  );
}
