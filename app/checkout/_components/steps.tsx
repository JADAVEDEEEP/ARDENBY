import { Check } from 'lucide-react';

// Bag is always finished by the time checkout opens; "Done" is reached once the order is placed.
const STEPS = ['Bag', 'Checkout', 'Done'] as const;

/** Compact text stepper: Bag - Checkout - Done, joined by a thin line. */
export function Steps({ placed }: { placed: boolean }) {
  const current = placed ? 2 : 1; // zero-based index of the current step
  return (
    <ol className="ck-steps" aria-label="Checkout progress">
      {STEPS.map((label, i) => {
        const done = i < current || (placed && i === 2);
        const isCurrent = i === current && !placed;
        return (
          <li key={label} data-done={done} data-current={isCurrent} aria-current={isCurrent ? 'step' : undefined}>
            {done && <Check className="ck-step-check" strokeWidth={2.5} aria-hidden />}
            <span>
              {label}
              <span className="sr-only">{done ? ' (done)' : isCurrent ? ' (current step)' : ' (upcoming)'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
