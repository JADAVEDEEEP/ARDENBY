'use client';

import { useEffect, useMemo, useState } from 'react';

import Link from 'next/link';

import { X } from 'lucide-react';

import { useBanners } from '@/hooks/use-banners';
import { isSafeBannerLink } from '@/lib/banner-api';

type Item = { key: string; text: string; first: string; rest: string; href: string };

const split = (text: string) => {
  const [first, ...rest] = text.split(' ');
  return { first, rest: rest.join(' ') };
};

const FALLBACK: Item[] = [{ key: 'default', text: "Premium men's clothing crafted for the bold", ...split("Premium men's clothing crafted for the bold"), href: '/shop' }];

/** Black strip above the header. Every live banner's heading scrolls past as a marquee. Scrolls away; the header sticks below. */
export function AnnouncementBar() {
  const [open, setOpen] = useState(true);
  const { banners } = useBanners();

  // Pages that size themselves to the viewport (the hero) read --kv-top from <html>.
  useEffect(() => {
    document.documentElement.dataset.bar = open ? 'on' : 'off';
    return () => {
      delete document.documentElement.dataset.bar;
    };
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const list = banners
      .map((b) => {
        const text = (b.title?.trim() || b.name || '').replace(/\s+/g, ' ');
        return { key: b.id, text, ...split(text), href: isSafeBannerLink(b.linkUrl) ? b.linkUrl : '/shop' };
      })
      .filter((i) => i.text);
    return list.length ? list : FALLBACK;
  }, [banners]);

  if (!open) return null;

  // Repeat the set so one half always overfills the screen; the track moves -50% for a seamless loop.
  const reps = Math.max(2, Math.ceil(8 / items.length));
  const half = Array.from({ length: reps }, (_, r) => items.map((i) => ({ ...i, key: `${r}-${i.key}` }))).flat();

  const row = (suffix: string, hidden: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {half.map((i) => (
        <li key={`${suffix}-${i.key}`} className="flex items-center">
          <Link
            href={i.href}
            tabIndex={hidden ? -1 : undefined}
            className="whitespace-nowrap px-6 text-[12px] font-bold uppercase tracking-[0.14em] text-white hover:text-white/80 sm:text-[13px]"
          >
            <span className="text-[var(--red)]">{i.first}</span>
            {i.rest && ` ${i.rest}`}
          </Link>
          <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-[var(--red)]" />
        </li>
      ))}
    </ul>
  );

  return (
    <div role="note" data-kv-bar className="group relative flex w-full overflow-hidden bg-[var(--black)] py-2.5 pr-11">
      <div className="kv-bar-track flex w-max group-hover:[animation-play-state:paused]">
        {row('a', false)}
        {row('b', true)}
      </div>
      <button
        type="button"
        aria-label="Close announcement"
        onClick={() => setOpen(false)}
        className="absolute right-0 top-0 z-10 flex h-full w-11 items-center justify-center bg-[var(--black)] text-white/80 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
