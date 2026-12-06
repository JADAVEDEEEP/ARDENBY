import { formatINR } from '@/lib/format';
import { Steps } from './steps';

/** "Checkout" title, one summary line and the compact stepper. Replaces the old full-width hero. */
export function PageTitle({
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
    <div className="ck-titlebar">
      <div>
        <h1 className="ck-title">Checkout</h1>
        <p className="ck-sub">{parts.join(' · ')}</p>
      </div>
      <Steps placed={placed} />
    </div>
  );
}
