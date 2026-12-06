'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';

/** 16px square checkbox row with a count on the right. */
export function CheckRow({
  label,
  count,
  checked,
  onToggle,
  disabled = false,
}: {
  label: string;
  count?: number;
  checked: boolean;
  onToggle: () => void;
  /** Used for options with nothing behind them (count 0); a selected option stays clickable so it can be cleared. */
  disabled?: boolean;
}) {
  const off = disabled && !checked;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={off}
      onClick={onToggle}
      className={cn('group flex min-h-[44px] w-full items-center gap-3 text-left lg:min-h-[38px]', off && 'cursor-not-allowed opacity-45')}
    >
      <span
        aria-hidden
        className={cn(
          'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border-[1.5px] transition-colors',
          checked ? 'border-[var(--ink)] bg-[var(--ink)]' : 'border-[#6B6B6B] group-hover:border-[var(--ink)]'
        )}
      >
        {checked && <Check className="h-3 w-3 stroke-[3] text-[var(--ivory)]" />}
      </span>
      <span className={cn('flex-1 text-[15px] leading-5 text-[var(--charcoal)]', checked && 'font-semibold text-[var(--ink)]')}>
        {label}
      </span>
      {typeof count === 'number' && <span className="text-[14px] tabular-nums text-[var(--soft)]">{count}</span>}
    </button>
  );
}

/** Label + switch row ("In stock only", "On sale"). */
export function ToggleRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-[44px] w-full items-center justify-between text-left text-[14px] lg:min-h-[38px] text-[var(--charcoal)]"
    >
      <span>{label}</span>
      <span
        aria-hidden
        className={cn(
          'relative h-5 w-9 rounded-full transition-colors',
          checked ? 'bg-[var(--ink)]' : 'bg-[var(--line)]'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-4 w-4 rounded-full bg-[var(--ivory)] transition-all',
            checked ? 'left-[18px]' : 'left-0.5'
          )}
        />
      </span>
    </button>
  );
}

/** Long lists show the first `limit` rows plus anything selected; "+ N more" reveals the rest. */
export function ShowMore<T>({
  items,
  limit = 6,
  isSelected,
  render,
}: {
  items: T[];
  limit?: number;
  isSelected: (item: T) => boolean;
  render: (item: T) => React.ReactNode;
}) {
  const [all, setAll] = useState(false);
  const overflow = items.length - limit;
  const visible = all || overflow <= 1 ? items : items.filter((item, i) => i < limit || isSelected(item));
  const hidden = items.length - visible.length;
  return (
    <div>
      {visible.map(render)}
      {overflow > 1 && (hidden > 0 || all) && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          aria-expanded={all}
          className="mt-1 inline-flex min-h-[44px] items-center text-[14px] font-medium text-[var(--ink)] underline underline-offset-4 hover:text-[var(--red)] lg:min-h-[32px]"
        >
          {all ? 'Show less' : `+ ${hidden} more`}
        </button>
      )}
    </div>
  );
}
