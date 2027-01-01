'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { X } from 'lucide-react';

/** The store offers that scroll past. Keep these in step with the real shipping, coupon and returns rules. */
const OFFERS = [
  { text: 'Free shipping', accent: 'for members', href: '/membership' },
  { text: 'Flat 10% off:', accent: 'KOVENIK10', href: '/shop' },
  { text: 'COD', accent: 'available', href: '/shipping' },
  { text: 'Easy', accent: '7-day returns', href: '/returns' },
] as const;

/** Repeats per half, so one half always overfills the screen; the track moves -50% for a seamless loop. */
const REPEATS = 4;

/** Black strip (white + red text) above the (black) header. The store offers scroll past as a marquee. Scrolls away; the header sticks below. */
export function AnnouncementBar() {
  const [open, setOpen] = useState(true);

  // Pages that size themselves to the viewport (the hero) read --kv-top from <html>.
  useEffect(() => {
    document.documentElement.dataset.bar = open ? 'on' : 'off';
    return () => {
      delete document.documentElement.dataset.bar;
    };
  }, [open]);

  if (!open) return null;

  const row = (copy: number) => (
    <ul className="flex shrink-0 items-center" aria-hidden={copy > 0 || undefined}>
      {Array.from({ length: REPEATS }, (_, r) =>
        OFFERS.map((offer) => (
          <li key={`${r}-${offer.text}`} className="flex items-center" aria-hidden={r > 0 || undefined}>
            <Link
              href={offer.href}
              tabIndex={copy > 0 || r > 0 ? -1 : undefined}
              className="kv-condensed whitespace-nowrap px-5 text-[13px] !leading-9 tracking-[0.04em] text-white underline-offset-4 hover:underline sm:px-6"
            >
              {offer.text} <span className="text-[#FF3340]">{offer.accent}</span>
            </Link>
            <span aria-hidden="true" className="kv-round h-[5px] w-[5px] rounded-full bg-[var(--white)]" />
          </li>
        ))
      )}
    </ul>
  );

  return (
    <div role="note" data-kv-bar className="kv-hero-fonts group relative flex h-9 w-full items-center overflow-hidden bg-[var(--black)] pr-11">
      <div className="kv-bar-track flex w-max group-hover:[animation-play-state:paused]">
        {row(0)}
        {row(1)}
      </div>
      <button
        type="button"
        aria-label="Close announcement"
        onClick={() => setOpen(false)}
        className="absolute right-0 top-0 z-10 flex h-full w-11 items-center justify-center bg-[var(--black)] text-white hover:text-[#FF3340] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
