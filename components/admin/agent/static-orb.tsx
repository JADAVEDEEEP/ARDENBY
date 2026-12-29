import { cn } from '@/lib/utils';
import type { OrbState } from './types';

// The still orb: shown while the 3D one loads, with reduced motion, and when WebGL is missing.
const DOTS = Array.from({ length: 260 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 260;
  const ring = Math.sqrt(1 - y * y);
  const turn = i * Math.PI * (3 - Math.sqrt(5));
  const front = (Math.sin(turn) * ring + 1) / 2;
  return { x: 50 + Math.cos(turn) * ring * 34, y: 50 + y * 34, r: 0.35 + front * 0.75, o: 0.2 + front * 0.8, red: i % 4 === 0 };
});

export function StaticOrb({ state }: { state: OrbState }) {
  return (
    <svg viewBox="0 0 100 100" className={cn('h-full w-full', state === 'asleep' && 'opacity-50')} aria-hidden="true">
      {state !== 'asleep' && <circle cx="50" cy="50" r="42" fill="none" stroke={state === 'success' ? '#fff' : '#ff1f3d'} strokeWidth="0.8" />}
      {DOTS.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} opacity={d.o} fill={state !== 'success' && (d.red || state === 'error') ? '#ff1f3d' : '#fff'} />
      ))}
    </svg>
  );
}
