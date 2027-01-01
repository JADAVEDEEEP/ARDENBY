'use client';

import { useCallback, useEffect, useState } from 'react';

import { fetchDrops, isNoAccess, type Drop } from '@/lib/drops-api';

export type DropsState =
  | { status: 'loading' }
  | { status: 'ready'; drops: Drop[] }
  | { status: 'no-access' }
  | { status: 'error'; message: string };

/**
 * Loads the live drops (public). `enabled: false` makes no request at all.
 * `initial` = drops already read on the server: shown at once, then quietly refreshed.
 */
export function useDrops(enabled = true, initial: Drop[] | null = null) {
  const [state, setState] = useState<DropsState>(() => (initial ? { status: 'ready', drops: initial } : { status: 'loading' }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    if (!initial) setState({ status: 'loading' });
    fetchDrops()
      .then((drops) => {
        if (!alive) return;
        // Same drops as on screen: keep them, so nothing re-renders.
        setState((old) =>
          old.status === 'ready' && JSON.stringify(old.drops) === JSON.stringify(drops) ? old : { status: 'ready', drops },
        );
      })
      .catch((error) => {
        // With drops already on screen a failed refresh changes nothing.
        if (!alive || (initial && !isNoAccess(error))) return;
        if (isNoAccess(error)) setState({ status: 'no-access' });
        else setState({ status: 'error', message: error instanceof Error ? error.message : 'Could not load the drops.' });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial is only the first paint
  }, [enabled, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
