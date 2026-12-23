'use client';

import NotFound from '@/app/not-found';
import { DropEmpty, DropRing, DropRingSkeleton } from '@/components/drops/DropRing';
import { useDrops } from '@/components/drops/use-drops';

/**
 * /drops: the members-only Featured Drops ring. Access is decided by the API on every load:
 * guests, non-members and expired members see the normal "not found" page.
 */
export default function DropsPage() {
  const { state, retry } = useDrops(true);

  if (state.status === 'no-access') return <NotFound />;

  return (
    <main className="bg-[#F4F3F0] pb-16 pt-10 sm:pt-14">
      <div className="mx-auto max-w-[var(--ds-max)] px-[var(--ds-gutter)]">
        <header className="flex flex-col items-center text-center">
          <p className="ds-eyebrow !text-ds-signal">Members only</p>
          <h1 className="kv-section-title mt-2">Featured Drops</h1>
          <p className="mt-2 max-w-md text-[15px] leading-6 text-[#5C5A55]">
            Our rarest, most considered pieces. Drag, swipe or use the arrows to turn the ring.
          </p>
        </header>

        <div className="mt-8">
          {state.status === 'loading' && <DropRingSkeleton />}
          {state.status === 'error' && (
            <div className="py-16 text-center">
              <p className="text-[15px] text-[#0F0F10]">{state.message}</p>
              <button
                type="button"
                onClick={retry}
                className="mt-4 inline-flex min-h-[44px] items-center rounded bg-[#0F0F10] px-6 text-[12px] font-bold uppercase tracking-[0.16em] text-white"
              >
                Try again
              </button>
            </div>
          )}
          {state.status === 'ready' && (state.drops.length ? <DropRing drops={state.drops} /> : <DropEmpty />)}
        </div>
      </div>
    </main>
  );
}
