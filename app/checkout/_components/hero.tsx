import { RotateCcw, ShieldCheck, Truck, MapPin } from 'lucide-react';
import { formatINR } from '@/lib/format';
import { Steps } from './steps';

export function Hero({
  itemCount,
  memberShipping,
  savings,
  placed = false,
}: {
  itemCount: number;
  memberShipping: boolean;
  savings: number;
  placed?: boolean;
}) {
  const parts = [
    `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`,
    memberShipping ? 'Member shipping applied' : null,
    savings > 0 ? `You save ${formatINR(savings)}` : null,
  ].filter(Boolean);

  return (
    <>
      <section className="ck-hero" aria-label="Checkout">
        <span className="ck-watermark" aria-hidden>
          KOVENIK
        </span>
        <div className="ck-hero-in">
          <div>
            <h1 className="ck-title">
              Checkout<i>.</i>
            </h1>
            <p className="ck-sub">{parts.join(' · ')}</p>
          </div>
          <Steps placed={placed} />
        </div>
      </section>

      <div className="ck-strip">
        <ul aria-label="Why shop with KOVENIK">
          <li><Truck aria-hidden /> Free shipping for members</li>
          <li><RotateCcw aria-hidden /> 7-day easy returns</li>
          <li><ShieldCheck aria-hidden /> Secure payments</li>
          <li><MapPin aria-hidden /> Pan-India delivery</li>
        </ul>
      </div>
    </>
  );
}
