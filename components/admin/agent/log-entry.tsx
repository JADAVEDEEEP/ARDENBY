'use client';

import { Check, ChevronDown, Loader2, X } from 'lucide-react';

import { Notice } from '@/components/admin/ui';
import { cn } from '@/lib/utils';
import { ResultCards } from './result-cards';
import type { Entry } from './types';

// The only formatting the agent uses is **bold**; everything is rendered as text, never as HTML.
function RichText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap break-words">
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part
      )}
    </p>
  );
}

function Checks({ entry }: { entry: Entry }) {
  const checks = entry.checks ?? [];
  // Problems first: they are what needs doing.
  const order = { fail: 0, skipped: 1, pass: 2 };
  const sorted = [...checks].sort((a, b) => order[a.status] - order[b.status]);
  if (!checks.length) return null;
  return (
    <details className="group mt-2" open={checks.some((c) => c.status === 'fail') || undefined}>
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-[14px] font-semibold text-[#11162B]">
        {entry.report
          ? `${entry.report.passed} pass, ${entry.report.failed} fail, ${entry.report.skipped} skipped`
          : `${checks.length} checks done`}
        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="divide-y divide-[#E3E5EE] rounded-lg border border-[#E3E5EE] bg-white">
        {sorted.map((c, i) => (
          <li key={i} className="flex gap-3 px-3 py-2 text-[14px]">
            <span
              className={cn(
                'w-14 shrink-0 font-semibold',
                c.status === 'pass' && 'text-[#17603F]',
                c.status === 'fail' && 'text-[#9A2C1F]',
                c.status === 'skipped' && 'text-[#7A4F00]'
              )}
            >
              {c.status === 'pass' ? 'Pass' : c.status === 'fail' ? 'Fail' : 'Skipped'}
            </span>
            <span className="min-w-0 break-words text-[#11162B]">
              {c.area}: {c.name}
              {c.detail && <span className="block text-[#5A6075]">{c.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function LogEntry({ entry, onPick }: { entry: Entry; onPick: (name: string, number?: number) => void }) {
  if (entry.type === 'you') {
    return (
      <div className="ml-auto w-fit max-w-[85%] rounded-xl bg-[#4338CA] px-4 py-3 text-[15px] text-white">
        <p className="whitespace-pre-wrap break-words">{entry.text}</p>
      </div>
    );
  }
  if (entry.type === 'agent') {
    return (
      <div className="max-w-2xl text-[15px] leading-relaxed text-[#11162B]">
        <RichText text={entry.text} />
      </div>
    );
  }
  if (entry.type === 'error') return <Notice tone="error">{entry.text}</Notice>;
  if (entry.type === 'decision') {
    return <p className="text-right text-[14px] text-[#5A6075]">{entry.approved ? 'You said Yes' : `You said ${entry.text}`}</p>;
  }
  return (
    <div className="text-[14px] text-[#5A6075]">
      <div className="flex items-center gap-2">
        {entry.status === 'running' && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#4338CA]" aria-hidden="true" />}
        {entry.status === 'done' && <Check className="h-4 w-4 shrink-0 text-[#17603F]" aria-hidden="true" />}
        {entry.status === 'failed' && <X className="h-4 w-4 shrink-0 text-[#9A2C1F]" aria-hidden="true" />}
        <span className="min-w-0 break-words">
          {entry.text}
          {entry.status === 'failed' && entry.error ? `: ${entry.error}` : ''}
        </span>
      </div>
      <Checks entry={entry} />
      {entry.card && (
        <div className="mt-3">
          <ResultCards card={entry.card} onPick={onPick} />
        </div>
      )}
    </div>
  );
}
