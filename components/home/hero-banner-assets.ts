import type { PublicBanner } from '@/lib/banner-api';

/**
 * Hero campaign photos (public/images/hero-campaign), matched to the live banners by banner name.
 * The API still decides which banners are live, their order and their links; these only replace the picture and
 * supply the overlay words and the look.
 *   <slug>-wide.webp    laptop, desktop, tablet: the photo with its empty wall extended on both sides, models untouched (?v= beats old browser caches).
 *   <slug>-square.webp  phones: a square cut around the model(s).
 * `side` is the empty side of the wide photo, where the text goes. `theme` picks the colours and type in
 * hero-banner.module.css, taken from that photo's clothes and backdrop.
 */
export type HeroTheme = 'slate' | 'studio' | 'varsity' | 'graphite' | 'gallery';
export type HeroBanner = PublicBanner & { side?: 'left' | 'right'; theme?: HeroTheme; badge?: string };

type Entry = { side: 'left' | 'right'; theme: HeroTheme; badge: string; title: string; subtitle: string; buttonText: string };

const LOCAL: Record<string, Entry> = {
  'new-collection': { side: 'left', theme: 'slate', badge: 'New drop', title: 'New Collection', subtitle: 'Discover the latest KOVENIK streetwear.', buttonText: 'Shop the collection' },
  'exclusive-offers': { side: 'left', theme: 'studio', badge: 'Flat 10% off', title: 'Exclusive Offers', subtitle: 'Special offers. Free shipping for members.', buttonText: 'Shop the offers' },
  'best-sellers': { side: 'left', theme: 'varsity', badge: 'Most loved', title: 'Best Sellers', subtitle: 'Pieces everyone keeps coming back for.', buttonText: 'Shop best sellers' },
  'limited-time-sale': { side: 'left', theme: 'graphite', badge: 'Grab it now', title: 'Limited Time Sale', subtitle: 'Grab your favourites before they are gone.', buttonText: 'Shop the sale' },
  'premium-streetwear': { side: 'left', theme: 'gallery', badge: 'Premium edit', title: 'Premium Streetwear', subtitle: 'Elevated essentials. KOVENIK Premium.', buttonText: 'Explore Premium' },
};

const slugify = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Swaps in the local photo, words and theme when they exist for this banner; other banners are left exactly as the API sent them. */
export function withHeroArt(banner: PublicBanner): HeroBanner {
  const slug = slugify(banner.name);
  const entry = LOCAL[slug];
  if (!entry) return banner;
  return {
    ...banner,
    imageUrl: `/images/hero-campaign/${slug}-wide.webp?v=3`,
    mobileImageUrl: `/images/hero-campaign/${slug}-square.webp`,
    title: banner.title ?? entry.title,
    subtitle: banner.subtitle ?? entry.subtitle,
    buttonText: banner.buttonText ?? entry.buttonText,
    side: entry.side,
    theme: entry.theme,
    badge: entry.badge,
  };
}
