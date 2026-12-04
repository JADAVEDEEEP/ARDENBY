import { Check } from 'lucide-react';

// Bag is always finished by the time checkout opens; "Done" is reached once the order is placed.
const STEPS = ['Bag', 'Checkout', 'Done'] as const;

export function Steps({ placed }: { placed: boolean }) {
  const current = placed ? 2 : 1; // zero-based index of the current step
  return (
    <ol className="ck-steps" aria-label="Checkout progress">
      {STEPS.map((label, i) => {
        const done = i < current || (placed && i === 2);
        const isCurrent = i === current && !placed;
        return (
          <li key={label} data-done={done} data-current={isCurrent || (placed && i === 2)} aria-current={isCurrent ? 'step' : undefined}>
            <span className="ck-step-box" aria-hidden>
              {done ? <Check className="ck-ico-s" strokeWidth={3} /> : i + 1}
            </span>
            <span className="ck-step-name">
              {label}
              <span className="sr-only">{done ? ' (done)' : isCurrent ? ' (current step)' : ' (upcoming)'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
