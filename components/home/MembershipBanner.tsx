'use client';

import Link from 'next/link';
import { ArrowRight, Gift, Layers, Tag, Truck } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

import { formatINR } from '@/lib/format';
import { fetchMembershipPlans, type MembershipPlan } from '@/lib/membership-api';

const RED = 'text-[#D5001C]';
const ICON = 'h-6 w-6';

type Benefit = { key: string; icon: ReactNode; title: ReactNode; text: string; badge?: string };

/**
 * Membership section: off-white (#FAFAFA), full width, and on desktop exactly one screen tall below the navbar.
 * Left: kicker, heading, price (from the live member plan, hidden until it loads) and Join now.
 * Right: the four benefits in equal cards. The discount figure also comes from the live plan.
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

  const discount = plan?.discountPercent ?? 0;

  const benefits: Benefit[] = [
    {
      key: 'discount',
      icon: <Tag className={ICON} strokeWidth={1.75} />,
      title:
        discount > 0 ? (
          <>
            Flat <span className={RED}>{discount}% off</span>
          </>
        ) : (
          'Member discount'
        ),
      text: 'on eligible products, every day',
    },
    { key: 'shipping', icon: <Truck className={ICON} strokeWidth={1.75} />, title: 'Free shipping', text: 'on every order' },
    { key: 'price', icon: <Layers className={ICON} strokeWidth={1.75} />, title: 'Member price', text: 'shown right on every product' },
    {
      key: 'drop',
      icon: <Gift className={ICON} strokeWidth={1.75} />,
      title: 'Feature Drop',
      text: 'Early access to new collections & limited editions',
      badge: 'New',
    },
  ];

  return (
    <section
      aria-labelledby="home-join"
      className="relative flex w-full items-center border-y border-[#EFEFEF] bg-[#FAFAFA] text-[#0A0A0A] md:min-h-[calc(100svh-72px)]"
    >
      <div className="grid w-full gap-8 px-5 py-10 sm:px-8 md:grid-cols-2 md:items-stretch md:gap-[clamp(32px,5vw,88px)] md:px-[clamp(32px,5vw,96px)] md:py-[clamp(28px,5vh,56px)]">
        {/* Left: pitch, price, CTA. */}
        <div className="flex min-w-0 flex-col justify-center">
          <p className="flex items-center gap-3 text-[12px] font-bold uppercase tracking-[0.22em] text-[#0A0A0A] md:text-[clamp(12px,1vw,15px)]">
            <span aria-hidden="true" className="h-[3px] w-10 bg-[#D5001C] md:w-14" />
            KOVENIK Membership
          </p>

          <div
            role="heading"
            aria-level={2}
            id="home-join"
            className="kv-condensed mt-4 text-[clamp(48px,13vw,72px)] uppercase italic leading-[0.9] tracking-[0.005em] md:mt-[clamp(12px,2vh,22px)] md:text-[clamp(58px,min(7vw,12vh),128px)]"
          >
            Join the
            <br />
            <span className={RED}>inner circle.</span>
          </div>

          <p className="mt-4 max-w-[34ch] text-[16px] leading-[1.5] text-[#4A4A4A] md:mt-[clamp(10px,1.8vh,20px)] md:text-[clamp(16px,1.5vw,22px)]">
            One membership for better prices on everything you wear.
          </p>

          {/* Fixed height so the button does not jump when the price arrives. */}
          <div className="mt-5 flex h-[52px] items-end gap-3 md:mt-[clamp(14px,2.4vh,26px)] md:h-[clamp(52px,8vh,88px)]">
            {plan && (
              <>
                <span className="text-[52px] font-extrabold leading-none tracking-[-0.02em] tabular-nums md:text-[clamp(52px,min(5.6vw,9vh),96px)]">
                  {formatINR(plan.price)}
                </span>
                <span className="text-[16px] pb-1 font-bold uppercase tracking-[0.08em] text-[#4A4A4A] md:text-[clamp(16px,1.5vw,22px)]">
                  / year
                </span>
              </>
            )}
          </div>

          <Link
            href="/membership"
            className="group mt-6 inline-flex h-14 w-full items-center justify-center gap-3 self-start !rounded-[8px] bg-[#D5001C] px-10 text-[15px] font-bold uppercase tracking-[0.08em] text-white transition-colors duration-200 hover:bg-[#0A0A0A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] max-sm:self-stretch sm:w-auto sm:min-w-[240px] md:mt-[clamp(16px,2.8vh,28px)] md:h-[clamp(56px,7.5vh,68px)] md:text-[clamp(15px,1.3vw,19px)]"
          >
            Join now
            <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </div>

        {/* Right: four equal benefit cards. */}
        <ul className="grid min-w-0 auto-rows-fr gap-3 md:h-full md:grid-rows-4 md:gap-[clamp(10px,1.8vh,16px)]">
          {benefits.map((b) => (
            <li
              key={b.key}
              className="flex min-h-[84px] items-center gap-4 !rounded-[8px] border border-[#EAEAEA] bg-white px-4 py-3 transition-colors duration-200 hover:border-[#D6D6D6] md:gap-5 md:px-6 md:py-[clamp(10px,1.6vh,18px)]"
            >
              <span
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center !rounded-[8px] border border-[#EFEFEF] bg-[#F7F7F7] text-[#0A0A0A] md:h-14 md:w-14"
              >
                {b.icon}
              </span>
              <span className="flex min-w-0 flex-col justify-center">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[18px] font-extrabold leading-[1.15] tracking-[-0.01em] md:text-[clamp(18px,1.7vw,26px)]">
                    {b.title}
                  </span>
                  {b.badge && (
                    <span className="!rounded-[4px] bg-[#D5001C] px-1.5 py-0.5 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em] text-white md:text-[11px]">
                      {b.badge}
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-[14px] leading-snug text-[#5C5C5C] md:text-[clamp(14px,1.15vw,17px)]">{b.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
