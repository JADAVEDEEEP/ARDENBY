'use client';

import Link from 'next/link';
import { useId, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

import { FAQ_CATEGORIES, FAQS } from './faq-data';
import type { FaqCategory, FaqItem } from './faq-data';

type Filter = 'All' | FaqCategory;

const normalize = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ');

function matches(item: FaqItem, terms: string[]) {
  if (terms.length === 0) return true;
  const haystack = normalize(`${item.q} ${item.a} ${item.category}`);
  return terms.every((t) => haystack.includes(t));
}

function Row({
  item,
  open,
  onToggle,
  showCategory,
}: {
  item: FaqItem;
  open: boolean;
  onToggle: () => void;
  showCategory: boolean;
}) {
  const panelId = useId();
  return (
    <li className="border-b border-[#E5E5E5]">
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="group flex min-h-[64px] w-full items-start justify-between gap-6 py-6 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E10600]"
        >
          <span className="min-w-0">
            {showCategory && (
              <span className="mb-1 block text-[13px] font-bold uppercase tracking-[0.18em] text-[#E10600]">
                {item.category}
              </span>
            )}
            <span
              className={cn(
                'block text-[19px] font-semibold leading-snug transition-colors md:text-[22px]',
                open ? 'text-[#E10600]' : 'text-[#0A0A0A] group-hover:text-[#E10600]'
              )}
            >
              {item.q}
            </span>
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'mt-1 flex h-9 w-9 shrink-0 items-center justify-center border-2 text-[22px] leading-none transition-all duration-300',
              open ? 'rotate-45 border-[#E10600] bg-[#E10600] text-white' : 'border-[#0A0A0A] text-[#0A0A0A] group-hover:border-[#E10600] group-hover:text-[#E10600]'
            )}
          >
            +
          </span>
        </button>
      </h2>
      {/* grid-rows 0fr -> 1fr animates height without measuring */}
      <div
        id={panelId}
        role="region"
        aria-label={item.q}
        className={cn(
          'grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out motion-reduce:transition-none',
          open ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden">
          <div className="max-w-[68ch] pb-8 pr-12 text-[17px] leading-[1.75] text-[#2A2A2A] md:text-[18px]">
            {item.a.split('\n\n').map((p) => (
              <p key={p} className="[&+p]:mt-4">
                {p}
              </p>
            ))}
            {item.link && (
              <Link
                href={item.link.href}
                tabIndex={open ? 0 : -1}
                className="mt-4 inline-block text-[15px] font-bold uppercase tracking-[0.12em] text-[#E10600] underline underline-offset-4 hover:text-[#E10600]"
              >
                {item.link.label} →
              </Link>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export function FaqClient() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [openId, setOpenId] = useState<string | null>(null);
  const searchId = useId();

  const terms = useMemo(() => normalize(query).split(/\s+/).filter(Boolean), [query]);

  const counts = useMemo(() => {
    const byCategory = new Map<Filter, number>([['All', 0]]);
    for (const c of FAQ_CATEGORIES) byCategory.set(c, 0);
    for (const item of FAQS) {
      if (!matches(item, terms)) continue;
      byCategory.set('All', (byCategory.get('All') ?? 0) + 1);
      byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + 1);
    }
    return byCategory;
  }, [terms]);

  const visible = useMemo(
    () => FAQS.filter((item) => (filter === 'All' || item.category === filter) && matches(item, terms)),
    [filter, terms]
  );

  const reset = () => {
    setQuery('');
    setFilter('All');
  };

  return (
    <div>
      {/* Search + filters */}
      <div className="border-b border-[#E5E5E5] bg-white py-6 md:py-8">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <form role="search" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor={searchId} className="sr-only">
              Search the FAQ
            </label>
            <div className="relative">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-[#2A2A2A]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpenId(null);
                }}
                placeholder="Search orders, shipping, returns, sizing…"
                autoComplete="off"
                className="h-[60px] w-full border-2 border-[#0A0A0A] bg-white pl-16 pr-4 text-[17px] text-[#0A0A0A] outline-none placeholder:text-[#2A2A2A] focus:border-[#E10600] md:h-[68px] md:text-[19px]"
              />
            </div>
          </form>

          <div role="group" aria-label="Filter by category" className="mt-6 flex flex-wrap gap-2">
            {(['All', ...FAQ_CATEGORIES] as Filter[]).map((c) => {
              const active = filter === c;
              const count = counts.get(c) ?? 0;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setFilter(c);
                    setOpenId(null);
                  }}
                  className={cn(
                    'min-h-[44px] border-2 px-4 text-[14px] font-bold uppercase tracking-[0.1em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E10600]',
                    active
                      ? 'border-[#E10600] bg-[#E10600] text-white'
                      : 'border-[#E5E5E5] bg-white text-[#0A0A0A] hover:border-[#0A0A0A]'
                  )}
                >
                  {c} <span className={cn('font-medium', active ? 'text-white/85' : 'text-[#2A2A2A]')}>({count})</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-16 lg:px-8">
        <p role="status" aria-live="polite" className="mb-2 text-[14px] font-semibold uppercase tracking-[0.16em] text-[#2A2A2A]">
          {visible.length === 0
            ? 'No matching questions'
            : `${visible.length} ${visible.length === 1 ? 'question' : 'questions'}${filter !== 'All' ? ` in ${filter}` : ''}`}
        </p>

        {visible.length > 0 ? (
          <ul className="border-t-2 border-[#0A0A0A]">
            {visible.map((item) => (
              <Row
                key={item.id}
                item={item}
                open={openId === item.id}
                onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                showCategory={filter === 'All'}
              />
            ))}
          </ul>
        ) : (
          <div className="border-2 border-dashed border-[#8A8A8A] bg-[#F5F5F5] px-6 py-16 text-center md:py-24">
            <p className="text-[clamp(28px,5vw,44px)] font-bold uppercase leading-[1]">
              Nothing found{query.trim() ? <> for “{query.trim()}”</> : null}
            </p>
            <p className="mx-auto mt-4 max-w-[46ch] text-[17px] leading-[1.7] text-[#2A2A2A]">
              Try a shorter or different word, switch category, or ask us directly and we will help.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <button
                type="button"
                onClick={reset}
                className="inline-flex min-h-[48px] items-center justify-center border-2 border-[#0A0A0A] px-8 text-[14px] font-bold uppercase tracking-[0.14em] text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
              >
                Clear search
              </button>
              <Link
                href="/contact"
                className="inline-flex min-h-[48px] items-center justify-center bg-[#E10600] px-8 text-[14px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:brightness-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E10600]"
              >
                Contact support
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Always-visible fallback */}
      <div className="bg-[#0A0A0A] py-16 text-white md:py-16">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <p className="text-[clamp(30px,5vw,48px)] font-bold uppercase leading-[1]">Still need an answer?</p>
            <p className="mt-4 max-w-[44ch] text-[17px] leading-[1.6] text-[#E5E5E5]">
              Send us your question with your order number, if you have one, and we will get back to you.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center bg-white px-8 text-[14px] font-bold uppercase tracking-[0.14em] text-[#0A0A0A] transition-colors hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Contact support
          </Link>
        </div>
      </div>
    </div>
  );
}
