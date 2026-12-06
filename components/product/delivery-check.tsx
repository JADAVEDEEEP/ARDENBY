'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';

import { MessageCircle } from 'lucide-react';

/** Optional: set NEXT_PUBLIC_WHATSAPP_NUMBER (digits with country code, e.g. 919876543210) to show a chat link. */
const WHATSAPP = String(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(/\D/g, '');

/**
 * Pincode check (UI + stub: there is no courier serviceability API, so it validates the format and
 * tells the shopper that exact delivery time is confirmed at checkout), the fit/model note,
 * payment trust line and return line shown beside Add to Cart.
 */
export function DeliveryAndTrust({ fit, productName }: { fit?: string; productName: string }) {
  const [pin, setPin] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setResult({ ok: false, text: 'Enter a valid 6-digit pincode.' });
      return;
    }
    setResult({
      ok: true,
      text: `Pincode ${pin} noted. Delivery time and availability for your area are confirmed at checkout.`,
    });
  };

  return (
    <div className="space-y-4 text-[13px] text-[var(--charcoal)]">
      <form onSubmit={check} noValidate>
        <label htmlFor="pdp-pincode" className="mb-2 block text-[14px] font-semibold text-[var(--ink)]">
          Check delivery
        </label>
        <div className="flex h-12 items-center rounded-[8px] border border-[#6B6B6B] bg-white pr-1 transition-colors duration-200 focus-within:border-[var(--ink)]">
          <input
            id="pdp-pincode"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
              setResult(null);
            }}
            placeholder="Enter pincode"
            aria-describedby={result ? 'pdp-pincode-result' : undefined}
            className="h-full min-w-0 flex-1 rounded-[8px] bg-transparent px-4 text-[16px] text-[var(--ink)] outline-none placeholder:text-[#6B6B6B]"
          />
          <button
            type="submit"
            className="h-11 shrink-0 rounded-[8px] px-4 text-[13px] font-bold uppercase tracking-[0.12em] text-[#D5001C] transition-colors duration-200 hover:bg-[#E5E5E5] active:bg-[#E5E5E5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
          >
            Check
          </button>
        </div>
        {result && (
          <p id="pdp-pincode-result" role="status" className={`mt-2 ${result.ok ? 'text-[var(--charcoal)]' : 'text-[#D5001C]'}`}>
            {result.text}
          </p>
        )}
      </form>

      {WHATSAPP && (
        <a
          href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi KOVENIK, I have a question about ${productName}.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-[var(--ink)] underline underline-offset-4"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> Questions? Chat on WhatsApp
        </a>
      )}
    </div>
  );
}
