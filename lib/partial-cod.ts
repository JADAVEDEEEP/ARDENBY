'use client';

import { useEffect, useState } from 'react';
import { apiUrl } from '@/lib/api-url';

// Partial COD: a small advance online now, the rest in cash on delivery.
// The rules live on the server (ArdenBy_Backend/config/partial-cod.js) and are read from
// GET /api/payments/partial-cod/config. The server also recomputes the advance from the cart
// for every payment, so what is shown here is a preview, never what is charged.

export type PartialCodRule = { max: number | null; type: 'flat' | 'percent'; value: number };
export type PartialCodConfig = { enabled: boolean; rules: PartialCodRule[] };

const toPaise = (rupees: number) => Math.round(Number(rupees) * 100);

/** Same maths as the server's getAdvanceAmount: first matching tier, rounded up to a rupee, never above the total. */
export function getAdvanceAmount(total: number, rules: PartialCodRule[]): number {
  const totalPaise = toPaise(total);
  if (!Number.isFinite(totalPaise) || totalPaise <= 0 || rules.length === 0) return 0;
  const rule = rules.find((r) => r.max === null || total <= r.max) ?? rules[rules.length - 1];
  const rawPaise = rule.type === 'percent' ? (totalPaise * rule.value) / 100 : toPaise(rule.value);
  return Math.min(Math.ceil(rawPaise / 100) * 100, totalPaise) / 100;
}

export function splitAdvance(total: number, rules: PartialCodRule[]) {
  const advance = getAdvanceAmount(total, rules);
  return { total, advance, balance: (toPaise(total) - toPaise(advance)) / 100 };
}

/** The advance rules, or null while loading / when the server cannot be reached. */
export function usePartialCodConfig(): { config: PartialCodConfig | null; loaded: boolean } {
  const [config, setConfig] = useState<PartialCodConfig | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('ardenby_token') : null;
    if (!token) {
      setLoaded(true);
      return;
    }
    fetch(apiUrl('/api/payments/partial-cod/config'), { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const next = data?.config;
        if (!cancelled && next && typeof next.enabled === 'boolean' && Array.isArray(next.rules)) setConfig(next);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { config, loaded };
}

const lc = (value: unknown) => String(value ?? '').trim().toLowerCase();
export const isPartialCodMethod = (method: unknown) => lc(method) === 'cod_partial';
export const isPartialPaid = (status: unknown) => lc(status) === 'partial_paid';
/** Cash on delivery in either form (plain, or with an advance). */
export const isCodMethod = (method: unknown) => ['cod', 'cod_partial'].includes(lc(method));
