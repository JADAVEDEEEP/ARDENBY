import type { PublicBanner } from '@/lib/banner-api';

/**
 * Text-free hero photos (public/images/hero-new), matched to the live banners by banner name.
 * The API still decides which banners are live, their order and their links; these only replace the picture and
 * supply the overlay words. `side` is the empty side of the photo where the text goes (desktop), `focus` is the
 * horizontal crop point that puts the model(s) in the middle of the 4:5 mobile frame. A 4:5 box shows 45% of a 16:9
 * photo, so focus = (model centre - 22.5%) / 55%.
 */
export type HeroBanner = PublicBanner & { side?: 'left' | 'right'; focus?: string };

type Entry = { slug: string; side: 'left' | 'right'; focus: string; title: string; subtitle: string; buttonText: string };

const LOCAL: Record<string, Entry> = {
  'new-collection': { slug: 'new-collection', side: 'left', focus: '97%', title: 'New Collection', subtitle: 'Discover the latest KOVENIK streetwear.', buttonText: 'Shop the collection' },
  'exclusive-offers': { slug: 'exclusive-offers', side: 'right', focus: '5%', title: 'Exclusive Offers', subtitle: 'Special offers. Free shipping over ₹999.', buttonText: 'Shop the offers' },
  'best-sellers': { slug: 'best-sellers', side: 'left', focus: '50%', title: 'Best Sellers', subtitle: 'Pieces everyone keeps coming back for.', buttonText: 'Shop best sellers' },
  'limited-time-sale': { slug: 'limited-time-sale', side: 'left', focus: '94%', title: 'Limited Time Sale', subtitle: 'Grab your favourites before they are gone.', buttonText: 'Shop the sale' },
  'premium-streetwear': { slug: 'premium-streetwear', side: 'left', focus: '94%', title: 'Premium Streetwear', subtitle: 'Elevated essentials. KOVENIK Premium.', buttonText: 'Explore Premium' },
};

const slugify = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Swaps in the local photo and overlay words when one exists for this banner; other banners are left exactly as the API sent them. */
export function withHeroArt(banner: PublicBanner): HeroBanner {
  const entry = LOCAL[slugify(banner.name)];
  if (!entry) return banner;
  return {
    ...banner,
    imageUrl: `/images/hero-new/${entry.slug}.jpg`,
    mobileImageUrl: null,
    title: banner.title ?? entry.title,
    subtitle: banner.subtitle ?? entry.subtitle,
    buttonText: banner.buttonText ?? entry.buttonText,
    side: entry.side,
    focus: entry.focus,
  };
}
