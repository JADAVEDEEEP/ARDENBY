import { HomeClient } from '@/components/home/HomeClient';
import { getServerBanners, getServerDrops, getServerHomeProducts } from '@/lib/server-catalog';

// Cached HTML, rebuilt in the background at most once a minute (same freshness as the catalogue CDN cache).
export const revalidate = 60;

export default async function HomePage() {
  const [banners, products, drops] = await Promise.all([getServerBanners(), getServerHomeProducts(), getServerDrops()]);
  return <HomeClient initialBanners={banners} initialProducts={products} initialDrops={drops} />;
}
