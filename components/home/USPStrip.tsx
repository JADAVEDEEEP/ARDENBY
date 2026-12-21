import { Banknote, RotateCcw, ShieldCheck, Truck } from 'lucide-react';

const ITEMS = [
  { Icon: Truck, text: 'Members Ship Free' },
  { Icon: Banknote, text: 'Cash on Delivery' },
  { Icon: RotateCcw, text: 'Easy Returns' },
  { Icon: ShieldCheck, text: 'Secure Payment' },
] as const;

/** Trust strip right under the hero: one row of four. Desktop only (hidden on phones and tablets, requested 2026-12-21). */
export function USPStrip() {
  return (
    <section aria-label="Why shop with KOVENIK" className="w-full bg-kv-band">
      <ul className="kv-gutter grid w-full grid-cols-4 gap-4 py-6">
        {ITEMS.map(({ Icon, text }) => (
          <li key={text} className="flex items-center justify-center gap-4">
            <Icon className="h-7 w-7 shrink-0 text-kv-gold" strokeWidth={1.8} aria-hidden="true" />
            <span className="kv-condensed text-[19px] leading-5 tracking-[0.06em] text-kv-ink">
              {text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
