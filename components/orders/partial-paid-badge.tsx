import { formatINR } from '@/lib/format';

// Amber "Partial Paid" badge for cash-on-delivery orders with an advance:
// the advance was paid online, the balance is due in cash on delivery.
// Text #7A4E0E on #FFF7E8 is about 7:1, so it stays readable at small sizes.
export function PartialPaidBadge({
  paid,
  due,
  className = '',
}: {
  paid: number;
  due: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full border px-3 py-1 text-[13px] font-semibold leading-5 ${className}`}
      style={{ borderColor: 'var(--ds-warn, #B7791F)', background: '#FFF7E8', color: '#7A4E0E' }}
    >
      <span>Partial Paid</span>
      <span aria-hidden className="opacity-60">·</span>
      <span className="tabular-nums font-medium">
        Paid {formatINR(paid)} / Due {formatINR(due)}
      </span>
    </span>
  );
}
