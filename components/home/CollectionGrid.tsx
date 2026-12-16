import Image from 'next/image';
import Link from 'next/link';

import type { Product } from '@/types';

import { jakarta } from '@/components/layout/jakarta-font';
import { hasPlainBackground } from '@/lib/new-collection';
import { cn } from '@/lib/utils';

import { bebas } from './mobile-home-fonts';

import { SectionHeader } from './ui/SectionHeader';

/** Phone collection cards (2026-12-15). The image is filled in at render from the live catalogue. */
const COLLECTIONS = [
  { name: 'Apex Edition', slug: 'apex-edition', number: '01', colour: '#E3262B' },
  { name: 'Epic Thread', slug: 'epic-thread', number: '02', colour: '#3A2A22' },
  { name: 'Kovenik Premium', slug: 'ardenby-premium', number: '03', colour: '#14301F' },
  { name: 'The Print Club', slug: 'the-print-club', number: '04', colour: '#2A1A3A' },
  { name: 'Top Wear', slug: 'top-wear', number: '05', colour: '#4A1418' },
  { name: 'Bottom Wear', slug: 'bottom-wear', number: '06', colour: '#222222' },
] as const;

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

/** Desktop: every collection, three to a row. */
const DESKTOP_COLLECTIONS = [
  { slug: 'apex-edition', label: 'Apex Edition', text: 'Heavyweight silhouettes for everyday rotation' },
  { slug: 'epic-thread', label: 'Epic Thread', text: 'Premium graphics, clean streetwear finish' },
  { slug: 'ardenby-premium', label: 'Kovenik Premium', text: 'Elevated essentials built for daily wear' },
  { slug: 'the-print-club', label: 'The Print Club', text: 'Limited edition drop artwork' },
  { slug: 'top-wear', label: 'Top Wear', text: 'Oversized tees and polos, built to layer' },
  { slug: 'bottom-wear', label: 'Bottom Wear', text: 'Relaxed trousers with a clean drop' },
] as const;

/**
 * Collections: one tile per collection, each showing a real KOVENIK product from that collection.
 * No stock photography. A collection with no visible product uses another KOVENIK product photo; only if
 * there are no product photos at all is a clean branded tile shown (never another brand's image).
 */
export function CollectionGrid({ products }: { products: Product[] }) {
  // A collection with no visible product of its own borrows a photo from the live catalogue, a different
  // one per tile (spread across the list), so a tile is never blank.
  const withPhoto = products.filter((p) => p.images?.[0]);

  // Covers come from the photos that have a clean studio background (no printed text), one per tile and a
  // different garment colour each where possible. If none exist, the older per-collection logic below applies.
  const plain = withPhoto.filter(hasPlainBackground).sort((a, b) => a.id.localeCompare(b.id));
  const covers: string[] = [];
  const colours = new Set<string>();
  plain.forEach((p) => {
    const colour = String(p.colors?.[0] ?? p.id);
    if (covers.length < COLLECTIONS.length && !colours.has(colour)) {
      colours.add(colour);
      covers.push(p.images[0]);
    }
  });
  plain.forEach((p) => {
    if (covers.length < COLLECTIONS.length && !covers.includes(p.images[0])) covers.push(p.images[0]);
  });

  const used = new Set<string>();
  const ownPhoto = (slug: string) =>
    withPhoto.find((p) => (slug === 'best-seller' ? p.bestSeller : p.category === slug))?.images[0];
  COLLECTIONS.forEach((c) => {
    const own = ownPhoto(c.slug);
    if (own) used.add(own);
  });
  const spare = withPhoto.map((p) => p.images[0]).filter((url) => !used.has(url));
  let borrowed = 0;
  const pickSpare = () => {
    if (spare.length === 0) return undefined;
    const idx = Math.floor((spare.length / (COLLECTIONS.length + 1)) * (borrowed + 1)) % spare.length;
    borrowed += 1;
    return spare[idx];
  };

  const cards = COLLECTIONS.map((c, i) => ({
    ...c,
    image: covers[i] ?? ownPhoto(c.slug) ?? pickSpare(),
  }));

  return (
    <>
    {/* Phones: "Shop by collections" cards. Styles live in the .kv-mc block at the end of globals.css. */}
    <section aria-labelledby="home-collections" className={cn(bebas.variable, jakarta.variable, 'kv-mc bg-white px-4 py-8 text-[#0B0B0B] md:hidden')}>
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <p className="kv-mc-eyebrow">Shop by</p>
          <h2 id="home-collections" className="kv-mc-title">Collections</h2>
        </div>
        <Link href="/shop" className="kv-mc-viewall">
          View all <span aria-hidden="true">→</span>
        </Link>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <li className="col-span-full">
          <Link href="/shop" className="kv-mc-card kv-mc-all">
            <span aria-hidden="true" className="kv-mc-num">All</span>
            <span className="kv-mc-name">Shop everything</span>
            <span aria-hidden="true" className="kv-mc-arrow kv-mc-arrow-dark"><ArrowIcon /></span>
          </Link>
        </li>
        {cards.map((c) => (
          <li key={c.slug}>
            <Link href={`/shop?category=${c.slug}`} className="kv-mc-card" style={{ backgroundColor: c.colour }}>
              {c.image && (
                <>
                  <Image src={c.image} alt="" fill loading="lazy" sizes="(min-width: 640px) 33vw, 50vw" className="object-cover object-[50%_12%]" />
                  <span aria-hidden="true" className="absolute inset-0 bg-black/45" />
                </>
              )}
              <span aria-hidden="true" className="kv-mc-num">{c.number}</span>
              <span aria-hidden="true" className="kv-mc-arrow"><ArrowIcon /></span>
              <span className="kv-mc-name">
                <span className="kv-mc-accent">{c.name.split(' ')[0]}</span> {c.name.split(' ').slice(1).join(' ')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>

      <section aria-labelledby="home-collections-d" className="hidden bg-kv-bg py-12 md:block">
        <div className="mx-auto w-full max-w-[1100px] px-6">
          <SectionHeader id="home-collections-d" title="Collections" />
          <ul className="grid grid-cols-3 gap-x-6 gap-y-10">
            {DESKTOP_COLLECTIONS.map((c, i) => {
              const photo = covers[i] ?? ownPhoto(c.slug) ?? pickSpare();
              return (
                <li key={c.slug}>
                  <Link href={`/shop?category=${c.slug}`} className="group block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kv-ink">
                    <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-kv-img">
                      {photo ? (
                        <Image
                          src={photo}
                          alt={`${c.label} collection`}
                          fill
                          loading="lazy"
                          sizes="340px"
                          className="object-cover object-[50%_12%] transition duration-500 ease-out motion-reduce:transition-none [@media(hover:hover)]:group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center p-4 text-center">
                          <span className="kv-h text-[22px] font-semibold uppercase tracking-[0.12em] text-kv-ink/70">{c.label}</span>
                        </div>
                      )}
                    </div>
                    <p className="kv-h mt-4 text-[22px] font-bold uppercase leading-snug tracking-[0.06em] text-kv-ink transition-colors [@media(hover:hover)]:group-hover:text-kv-gold-text">
                      {c.label}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[15px] leading-[1.5] text-kv-sub">{c.text}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}
