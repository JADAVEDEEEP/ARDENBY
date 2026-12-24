import { HomeClient } from '@/components/home/HomeClient';
import { getServerBanners, getServerHomeProducts } from '@/lib/server-catalog';

// Cached HTML, rebuilt in the background at most once a minute (same freshness as the catalogue CDN cache).
export const revalidate = 60;

export default async function HomePage() {
  const [banners, products] = await Promise.all([getServerBanners(), getServerHomeProducts()]);
  return <HomeClient initialBanners={banners} initialProducts={products} />;
}
