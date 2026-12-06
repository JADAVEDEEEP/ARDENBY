'use client';

import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useState } from 'react';

import { formatINR } from '@/lib/format';
import { fetchMembershipPlans, type MembershipPlan } from '@/lib/membership-api';

/**
 * Black membership banner. Figures come from the live member plan (nothing is shown until it loads).
 * The newsletter is its own section below (see Newsletter.tsx).
 */
export function MembershipBanner() {
  const [plan, setPlan] = useState<MembershipPlan | undefined>();

  useEffect(() => {
    const controller = new AbortController();
    fetchMembershipPlans(controller.signal)
      .then((plans) => setPlan(plans[0]))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return (
    <section
      aria-labelledby="home-join"
      className="on-dark relative w-full overflow-hidden bg-kv-ink text-white [background-image:radial-gradient(60%_80%_at_0%_0%,rgba(225,6,0,0.22),transparent_70%)]"
    >
      <div className="mx-auto grid w-full max-w-[1360px] items-center gap-10 px-4 py-16 md:grid-cols-[1.15fr_1fr] md:gap-20 md:px-10 md:py-32">
        <div>
          <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.24em] text-[#D4D4D4] md:text-[14px]">
            <span aria-hidden="true" className="h-[2px] w-10 bg-kv-gold" />
            KOVENIK Membership
          </p>
          <div
            role="heading"
            aria-level={2}
            id="home-join"
            className="mt-5 text-[40px] font-extrabold uppercase leading-[1.02] tracking-[0.02em] text-white md:text-[68px]"
          >
            Join the
            <br />
            inner circle.
          </div>
          <p className="mt-6 max-w-[540px] text-[16px] leading-[1.65] text-kv-mist md:text-[20px]">
            One membership for better prices on everything you wear.
          </p>

          {plan && plan.discountPercent > 0 && (
            <p className="mt-8 flex items-baseline gap-3">
              <span className="text-[48px] font-extrabold leading-none tabular-nums text-white md:text-[64px]">{formatINR(plan.price)}</span>
              <span className="text-[16px] font-semibold uppercase tracking-[0.12em] text-[#B5B5B5] md:text-[18px]">a year</span>
            </p>
          )}

          <Link
            href="/membership"
            className="mt-8 inline-flex h-14 min-w-[200px] items-center justify-center gap-3 bg-kv-gold px-10 text-[15px] font-bold uppercase tracking-[0.12em] text-white transition duration-200 hover:brightness-90 active:translate-y-px md:h-16 md:text-[16px]"
          >
            Join now
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>

        {plan && (
          <ul className="grid gap-3 md:gap-4">
            {[
              plan.discountPercent > 0 ? `Flat ${plan.discountPercent}% off eligible products, every day` : 'Member prices on eligible products',
              'Free shipping on every order',
              'Member price shown right on every product',
            ].map((t) => (
              <li
                key={t}
                className="flex items-center gap-5 border border-white/15 bg-white/[0.04] px-5 py-5 text-[16px] font-semibold leading-[1.4] text-white md:px-7 md:py-7 md:text-[19px]"
              >
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-kv-gold md:h-12 md:w-12">
                  <Check className="h-5 w-5 text-white md:h-6 md:w-6" strokeWidth={2.6} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
