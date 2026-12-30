'use client';

import Link from 'next/link';

import { StatusPill, btnOutline } from '@/components/admin/ui';
import { cn } from '@/lib/utils';
import type { AnalysisArea, AnalysisData } from './types';

const AREAS: [AnalysisArea, string][] = [['security', 'Security'], ['speed', 'Speed'], ['shop', 'Shop'], ['seo', 'SEO']];
const LABEL = Object.fromEntries(AREAS) as Record<AnalysisArea, string>;
const TONE = { Critical: 'error', High: 'error', Medium: 'warning', Low: 'neutral' } as const;
const colour = (score: number) => (score >= 80 ? 'bg-[#17603F]' : score >= 50 ? 'bg-[#B77900]' : 'bg-[#9A2C1F]');
const box = 'rounded-xl border border-[#E3E5EE] bg-white';
const heading = 'mb-2 text-[15px] font-semibold text-[#11162B]';

/** The website analysis: scores, problems with what, why and how, waiting work, and what was not checked. */
export function AnalysisCard({ data, limit, onFix, busy }: { data: AnalysisData; limit: number; onFix?: (n: number) => void; busy?: boolean }) {
  const { scores, checks } = data;
  const shown = Math.min(limit, data.problems.length);
  return (
    <div className="space-y-6 text-[14px] text-[#5A6075]">
      <section aria-label="Scores" className={cn(box, 'p-4 sm:p-6')}>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-10">
          <div className="shrink-0">
            <p>Overall score</p>
            <p className="mt-1 text-[#11162B]">
              {scores.overall === null ? (
                <strong className="text-[24px]">Not checked</strong>
              ) : (
                <>
                  <strong className="text-[52px] leading-none tracking-tight tabular-nums">{scores.overall}</strong>
                  <span className="text-[16px] text-[#5A6075]"> / 100</span>
                </>
              )}
            </p>
          </div>
          <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-6 gap-y-4">
            {AREAS.map(([area, label]) => {
              const score = scores[area];
              const { ran, total } = data.areas[area];
              return (
                <div key={area}>
                  <dt className="font-medium text-[#11162B]">{label}</dt>
                  <dd>
                    <span className="text-[20px] font-bold tabular-nums text-[#11162B]">{score ?? 'Not checked'}</span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#ECEDF3]" aria-hidden="true">
                      {score !== null && <span className={cn('block h-full rounded-full', colour(score))} style={{ width: `${score}%` }} />}
                    </span>
                    <span className="mt-1 block text-[13px]">
                      {ran} of {total} checks ran
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
        <p className="mt-5 border-t border-[#E3E5EE] pt-4">
          {checks.ran} of {checks.total} checks ran, {checks.passed} passed. Checks that did not run change no score. A high score is not proof that the site cannot be hacked.
          {!data.saved && ' This result was not saved.'}
        </p>
      </section>

      <section>
        <h3 className={heading}>{data.problems.length ? `Problems (${data.problems.length})` : 'No problems found'}</h3>
        {shown > 0 && (
          <ol className={cn(box, 'divide-y divide-[#E3E5EE]')}>
            {data.problems.slice(0, shown).map((p, i) => (
              <li key={p.id} className="flex items-start gap-3 px-4 py-4">
                <span className="flex h-8 min-w-[32px] shrink-0 items-center justify-center rounded-lg bg-[#11162B] px-1.5 text-[16px] font-bold tabular-nums text-white">
                  <span className="sr-only">Number </span>
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <p className="min-w-0 break-words text-[15px] font-semibold text-[#11162B]">{p.title}</p>
                    <StatusPill tone={p.fixed ? 'success' : TONE[p.severity]}>{p.fixed ? 'Fixed' : p.severity}</StatusPill>
                  </div>
                  <p className="mt-0.5 break-words">
                    {LABEL[p.area]}
                    {p.detail && `: ${p.detail}`}
                  </p>
                  <p className="mt-2 break-words text-[#11162B]">{p.why}</p>
                  <p className="mt-1 break-words text-[#11162B]">
                    <strong>How to fix: </strong>
                    {p.how}
                  </p>
                  {p.fixes > 0 && onFix && (
                    <button type="button" disabled={busy} onClick={() => onFix(i + 1)} className={cn(btnOutline, 'mt-3 min-h-[48px]')}>
                      Fix karo{p.fixes > 1 && ` (${p.fixes} left)`}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        {shown < data.problems.length && (
          <p className="mt-3">
            Showing {shown} of {data.problems.length}. Say “show more”.
          </p>
        )}
      </section>

      <section>
        <h3 className={heading}>Pending work ({data.pendingTotal})</h3>
        <ul className={cn(box, 'divide-y divide-[#E3E5EE]')}>
          {data.pending.map((p) => (
            <li key={p.title}>
              <Link href={p.open} className="flex min-h-[44px] items-center justify-between gap-4 px-4 py-3 hover:bg-[#F5F6FA]">
                <span className="min-w-0 break-words">
                  <span className="block text-[15px] font-medium text-[#11162B]">{p.title}</span>
                  {p.count !== null && p.detail}
                </span>
                <strong className="shrink-0 text-[16px] tabular-nums text-[#11162B]">{p.count ?? 'Not checked'}</strong>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {data.notChecked.length > 0 && (
        <section>
          <h3 className={heading}>Not checked ({data.notChecked.length})</h3>
          <ul className={cn(box, 'divide-y divide-[#E3E5EE]')}>
            {data.notChecked.map((c) => (
              <li key={c.title} className="px-4 py-3">
                <p className="break-words text-[15px] font-medium text-[#11162B]">{c.title}</p>
                <p className="break-words">
                  {LABEL[c.area]}: {c.detail}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
