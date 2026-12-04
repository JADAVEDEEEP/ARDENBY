'use client';

import { useId, useState } from 'react';
import { ChevronUp, Plus } from 'lucide-react';

/** Sidebar accordion group: uppercase heading, chevron when open, "+" when collapsed. */
export function FilterGroup({
  title,
  defaultOpen = true,
  badge = 0,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  /** Number of filters selected inside this group. */
  badge?: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <section className="border-b border-[var(--line)] py-1">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-[48px] w-full items-center justify-between gap-2 text-left text-[16px] font-bold uppercase tracking-[0.06em] text-[var(--ink)] lg:min-h-[52px]"
        >
          <span className="flex items-center gap-2">
            {title}
            {badge > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center bg-[var(--ink)] px-1 text-[13px] font-semibold leading-none text-white">
                {badge}
              </span>
            )}
          </span>
          {open ? <ChevronUp className="h-5 w-5" aria-hidden /> : <Plus className="h-5 w-5" aria-hidden />}
        </button>
      </h3>
      <div id={panelId} hidden={!open} className="pb-5 pt-1">
        {children}
      </div>
    </section>
  );
}
