'use client';

import { btnDanger, btnOutline, btnPrimary } from '@/components/admin/ui';
import { cn } from '@/lib/utils';
import { Photo } from './result-cards';
import type { Action } from './types';

export function Approval({ actions, busy, onDecide }: { actions: Action[]; busy: boolean; onDecide: (yes: boolean) => void }) {
  const danger = actions.some((a) => a.danger);
  return (
    <section aria-label="Needs your approval" className="rounded-xl border-2 border-[#4338CA] bg-white p-4 sm:p-5">
      <h2 className="text-[16px] font-bold text-[#11162B]">
        {actions.length > 1 ? `Do these ${actions.length} changes?` : 'Do this change?'}
      </h2>
      <div className="mt-3 space-y-4">
        {actions.map((action, i) => (
          <div key={i} className="flex gap-4">
            {action.image && <Photo src={action.image} alt={action.title} sizes="80px" className="h-24 w-[76px] shrink-0 rounded-lg" />}
            <div className="min-w-0 flex-1">
              <p className="break-words text-[15px] font-semibold text-[#11162B]">{action.title}</p>
              <dl className="mt-1.5 space-y-1 text-[15px]">
                {action.rows.map((row, j) => (
                  <div key={j} className="flex flex-wrap gap-x-3">
                    <dt className="w-28 shrink-0 text-[#5A6075] sm:w-32">{row.label}</dt>
                    <dd className="min-w-0 break-words text-[#11162B]">
                      {row.from !== undefined && (row.to !== undefined ? <span className="text-[#5A6075]">{row.from || 'Not set'} → </span> : row.from)}
                      {row.to !== undefined && <strong>{row.to}</strong>}
                    </dd>
                  </div>
                ))}
              </dl>
              {action.note && (
                <p className={cn('mt-2 text-[14px] font-medium', action.danger ? 'text-[#9A2C1F]' : 'text-[#7A4F00]')}>{action.note}</p>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[15px] text-[#11162B]">
        {danger ? (
          actions.length === 1 && actions[0].confirm ? (
            <>
              Say <strong>“{actions[0].confirm}”</strong> or press the button.
            </>
          ) : (
            'Press the button. This cannot be approved by voice.'
          )
        ) : (
          <>
            Say <strong>“haan”</strong> or <strong>“nahi”</strong>.
          </>
        )}
      </p>
      <div className="mt-4 flex gap-3">
        <button type="button" disabled={busy} onClick={() => onDecide(true)} className={cn(danger ? btnDanger : btnPrimary, 'min-h-[44px] flex-1 sm:flex-none')}>
          Yes, do it
        </button>
        <button type="button" disabled={busy} onClick={() => onDecide(false)} className={cn(btnOutline, 'min-h-[44px] flex-1 sm:flex-none')}>
          No
        </button>
      </div>
    </section>
  );
}
