'use client';

import { useEffect, useState } from 'react';

import { useMemberPricing } from '@/hooks/use-member-pricing';

/**
 * true only for a signed-in customer with an active membership, after hydration.
 * DISPLAY ONLY (shows the members' Drops link and section). The server re-checks membership on
 * every drop request, so a stale value can never expose a drop.
 */
export function useIsMember(): boolean {
  const { member } = useMemberPricing();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && Boolean(member);
}
