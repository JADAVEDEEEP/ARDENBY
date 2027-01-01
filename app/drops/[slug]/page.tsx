import { fetchDropProduct } from '@/lib/site';
import { ProductView } from '@/app/product/[slug]/product-view';

// Made on the first visit, then served from the CDN and rebuilt in the background at most once a minute.
export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams(): { slug: string }[] {
  return [];
}

/** A Featured Drop: the full product page, open to everyone while the drop is live. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  // Dynamic params arrive URL-encoded.
  const { raw } = await fetchDropProduct(decodeURIComponent((await params).slug));
  return <ProductView drop initialProduct={raw} />;
}
