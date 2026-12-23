'use client';

import { useCallback, useEffect, useState } from 'react';

import { fetchDrops, isNoAccess, type Drop } from '@/lib/drops-api';

export type DropsState =
  | { status: 'loading' }
  | { status: 'ready'; drops: Drop[] }
  | { status: 'no-access' }
  | { status: 'error'; message: string };

/** Loads the live drops for the signed-in member. `enabled: false` makes no request at all. */
export function useDrops(enabled = true) {
  const [state, setState] = useState<DropsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setState({ status: 'loading' });
    fetchDrops()
      .then((drops) => alive && setState({ status: 'ready', drops }))
      .catch((error) => {
        if (!alive) return;
        if (isNoAccess(error)) setState({ status: 'no-access' });
        else setState({ status: 'error', message: error instanceof Error ? error.message : 'Could not load the drops.' });
      });
    return () => {
      alive = false;
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
