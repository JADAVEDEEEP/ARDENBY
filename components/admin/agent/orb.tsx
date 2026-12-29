'use client';

import { useEffect, useRef, useState } from 'react';

import { useMediaQuery } from '@/hooks/use-media-query';
import { createOrbScene, type OrbScene } from './orb-scene';
import { StaticOrb } from './static-orb';
import type { OrbState } from './types';

/** The 3D orb. Load it with next/dynamic (ssr: false): this file is what pulls three.js in. */
export default function Orb({ state, getLevel }: { state: OrbState; getLevel: () => number }) {
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [failed, setFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<OrbScene | null>(null);
  const live = still === false && !failed;

  useEffect(() => {
    if (!live || !host.current) return;
    try {
      scene.current = createOrbScene(host.current, getLevel, () => setFailed(true));
    } catch {
      setFailed(true);
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, [live, getLevel]);

  useEffect(() => scene.current?.setState(state), [state, live]);

  return live ? <div ref={host} className="h-full w-full" /> : <StaticOrb state={state} />;
}
