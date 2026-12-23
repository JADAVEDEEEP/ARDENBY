'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';

import { useIsMember } from '@/hooks/use-is-member';

import { DropRingSkeleton } from './DropRing';
import { useDrops } from './use-drops';

// The ring's code is only downloaded for members (guests never load it).
const DropRing = dynamic(() => import('./DropRing').then((m) => m.DropRing), {
  ssr: false,
  loading: () => <DropRingSkeleton />,
});

/**
 * Homepage section, active members only. Guests, non-members and expired members get nothing:
 * no heading, no request for drop data. Hidden too when no drop is live (the /drops page shows
 * the empty state instead).
 */
export function MembersDropsSection() {
  const isMember = useIsMember();
  const { state } = useDrops(isMember);

  if (!isMember) return null;
  if (state.status === 'no-access' || state.status === 'error') return null;
  if (state.status === 'ready' && state.drops.length === 0) return null;

  return (
    <section aria-labelledby="home-members-drops" className="bg-[#F4F3F0] py-12 sm:py-16">
      <div className="mx-auto max-w-[var(--ds-max)] px-[var(--ds-gutter)]">
        <div className="flex flex-col items-center text-center">
          <p className="ds-eyebrow !text-ds-signal">Members only</p>
          <h2 id="home-members-drops" className="kv-section-title mt-2">
            Featured Drops
          </h2>
          <p className="mt-2 max-w-md text-[15px] leading-6 text-[#5C5A55]">
            Our rarest pieces, released to KOVENIK members first.
          </p>
        </div>
        <div className="mt-6">
          {state.status === 'loading' ? <DropRingSkeleton /> : <DropRing drops={state.drops} />}
        </div>
        <div className="mt-4 text-center">
          <Link href="/drops" className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#0F0F10] underline underline-offset-4 hover:text-ds-signal">
            See all drops
          </Link>
        </div>
      </div>
    </section>
  );
}
