'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { StaticOrb } from './static-orb';
import type { OrbState } from './types';

const Orb = dynamic(() => import('./orb'), { ssr: false, loading: () => <StaticOrb state="asleep" /> });

/**
 * The dark stage with the orb in the middle: the page's main control. Tall while there is nothing to
 * show; with results it is smaller and stays under the admin header. The orb is the same element in
 * both, so it never reloads.
 */
export function Stage({
  compact, state, getLevel, caption, heard, mic, auto, onOrb, orbLabel, left, right,
}: {
  compact: boolean;
  state: OrbState;
  getLevel: () => number;
  /** What the assistant hears right now, or what to do next. */
  caption: string;
  heard: boolean;
  /** Shown whenever voice mode is running, so it is always clear if the microphone is on. */
  mic?: 'on' | 'off';
  auto: boolean;
  /** What tapping the orb does right now; without it the orb is only a picture. */
  onOrb?: () => void;
  orbLabel?: string;
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section
      aria-label="AI Agent"
      className={cn(
        'bg-[#070708] px-4 text-center text-white',
        compact ? 'sticky top-16 z-30 -mx-4 pb-3 pt-2 sm:-mx-6 md:top-[72px] md:mx-0' : 'pb-8 pt-4 sm:pb-10 sm:pt-6'
      )}
    >
      <h1 className="sr-only">AI Agent</h1>
      <div className={cn('grid items-center justify-items-center', compact ? 'grid-cols-[1fr_auto_1fr] gap-4' : 'grid-cols-2 gap-x-3')}>
        <button
          type="button"
          onClick={onOrb}
          disabled={!onOrb}
          aria-label={orbLabel || 'AI Agent'}
          className={cn(
            'rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-default',
            compact ? 'col-start-2 row-start-1 h-24 w-24' : 'col-span-2 h-[260px] w-[260px] sm:h-[360px] sm:w-[360px]'
          )}
        >
          <Orb state={state} getLevel={getLevel} />
        </button>
        {left && <div className={compact ? 'col-start-1 row-start-1 justify-self-end' : 'order-2 mt-6 justify-self-end'}>{left}</div>}
        {right && <div className={compact ? 'col-start-3 row-start-1 justify-self-start' : 'order-2 mt-6 justify-self-start'}>{right}</div>}
        <div className={cn('w-full max-w-2xl', compact ? 'col-span-3' : 'col-span-2 order-1')}>
          {(mic || auto) && (
            <p className="flex items-center justify-center gap-2 text-[14px] font-semibold">
              {mic && <span className={cn('h-2.5 w-2.5 rounded-full', mic === 'on' ? 'bg-[#FF1F3D]' : 'border border-white')} aria-hidden="true" />}
              {[mic && (mic === 'on' ? 'Mic on' : 'Mic off'), auto && 'Auto on'].filter(Boolean).join(', ')}
            </p>
          )}
          <p
            role="status"
            className={cn(
              'mt-1 text-balance break-words',
              heard || !compact ? 'text-white' : 'text-[#C9C9CE]',
              compact ? 'line-clamp-2 text-[16px] leading-snug' : 'min-h-[34px] text-[22px] font-semibold leading-snug sm:text-[26px]'
            )}
          >
            {caption}
          </p>
        </div>
      </div>
    </section>
  );
}

export const stageQuiet =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-white/30 px-3 text-[15px] font-semibold text-white outline-none transition-colors hover:border-white focus-visible:ring-2 focus-visible:ring-white sm:px-4';
