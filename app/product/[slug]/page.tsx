import { fetchProduct } from '@/lib/site';
import { ProductView } from './product-view';

// Made on the first visit, then served from the CDN and rebuilt in the background at most once a minute.
export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams(): { slug: string }[] {
  return [];
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  // Dynamic params arrive URL-encoded.
  const { raw } = await fetchProduct(decodeURIComponent((await params).slug));
  return <ProductView initialProduct={raw} />;
}
