'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { StaticOrb } from './static-orb';
import type { OrbState } from './types';

const Orb = dynamic(() => import('./orb'), { ssr: false, loading: () => <StaticOrb state="asleep" /> });

/**
 * The dark stage. Tall while the page is empty; once there is a conversation it becomes a slim bar that
 * stays under the admin header. The orb is the same element in both, so it never reloads.
 */
export function Stage({
  compact, state, getLevel, title, line, mic, onOrb, orbLabel, controls, corner,
}: {
  compact: boolean;
  state: OrbState;
  getLevel: () => number;
  title: string;
  line: string;
  /** Shown whenever voice mode is running, so it is always clear if the microphone is on. */
  mic?: 'on' | 'off';
  /** What tapping the orb does right now; without it the orb is only a picture. */
  onOrb?: () => void;
  orbLabel?: string;
  controls: ReactNode;
  corner?: ReactNode;
}) {
  return (
    <section
      aria-label="AI Agent"
      className={cn(
        'bg-[#070708] text-white',
        compact
          ? 'sticky top-16 z-30 -mx-4 flex flex-wrap items-center gap-x-3 px-3 py-2 sm:-mx-6 sm:px-6 md:top-[72px] md:mx-0 md:px-4'
          : 'relative flex flex-col items-center px-5 pb-6 pt-3 text-center sm:pb-8 sm:pt-6'
      )}
    >
      <button
        type="button"
        onClick={onOrb}
        disabled={!onOrb}
        aria-label={orbLabel || 'AI Agent'}
        className={cn(
          'shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-default',
          compact ? 'h-14 w-14' : 'h-[210px] w-[210px] sm:h-[340px] sm:w-[340px]'
        )}
      >
        <Orb state={state} getLevel={getLevel} />
      </button>
      <div className={cn('min-w-0', compact ? 'flex-1' : 'mt-1 w-full max-w-xl')}>
        <h1 className={cn('!text-white', compact ? 'sr-only' : 'text-[32px] font-bold leading-tight sm:text-[40px]')}>{title}</h1>
        {mic && (
          <p className={cn('flex items-center gap-2 text-[14px] font-semibold', !compact && 'mt-2 justify-center')}>
            <span className={cn('h-2.5 w-2.5 rounded-full', mic === 'on' ? 'bg-[#FF1F3D]' : 'border border-white')} aria-hidden="true" />
            {mic === 'on' ? 'Mic on' : 'Mic off'}
          </p>
        )}
        <p
          role="status"
          className={cn('break-words text-[#C9C9CE]', compact ? 'line-clamp-1 text-[14px] leading-snug sm:text-[15px]' : cn('min-h-[28px] text-[16px]', mic ? 'mt-1' : 'mt-2'))}
        >
          {line}
        </p>
      </div>
      <div className={cn('flex flex-wrap items-center gap-2', compact ? 'shrink-0' : 'mt-3 justify-center')}>{controls}</div>
      {corner && <div className={compact ? 'shrink-0' : 'absolute right-3 top-3'}>{corner}</div>}
    </section>
  );
}

export const stageButton =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg px-4 text-[15px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50';
export const stagePrimary = cn(stageButton, 'bg-[#D5001C] text-white hover:bg-[#B00017]');
export const stageQuiet = cn(stageButton, 'border border-white/30 text-white hover:border-white');
