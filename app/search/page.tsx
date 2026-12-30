import Link from 'next/link';
import { ProductCard } from '@/components/home/ProductCard';
import { catalogUrl } from '@/lib/api-url';
import { normalizeApiProduct } from '@/lib/home-products';
import type { ApiProduct } from '@/lib/home-products';
import type { Product } from '@/types';

export const dynamic = 'force-dynamic';

const SERIF = { fontFamily: 'var(--font-inter), system-ui, sans-serif' };

async function searchProducts(query: string): Promise<{ products: Product[]; failed: boolean }> {
  try {
    const params = new URLSearchParams({ page: '1', limit: '60' });
    if (query) params.set('search', query);

    const response = await fetch(catalogUrl(`/api/products?${params.toString()}`), {
      cache: 'no-store',
    });

    if (!response.ok) return { products: [], failed: true };

    const data = await response.json();
    const list: ApiProduct[] = Array.isArray(data?.products) ? data.products : [];

    return {
      products: list
        .map((item) => normalizeApiProduct(item))
        .filter((product) => Boolean(product.id && product.slug && product.name)),
      failed: false,
    };
  } catch {
    return { products: [], failed: true };
  }
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() || '';
  const { products: results, failed } = await searchProducts(query);

  return (
    <main
      className="min-h-[70vh] bg-white px-4 py-12 text-[#0A0A0A] sm:px-8 lg:px-8 lg:py-16"
    >
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-1.5 w-1.5 rotate-45 bg-ds-signal" />
          <p className="text-[13px] font-semibold uppercase tracking-[0.25em] text-ds-signal">
            Search
          </p>
        </div>

        <h1 className="text-[32px] leading-tight sm:text-[44px]" style={SERIF}>
          {query ? `Results for “${query}”` : 'All products'}
        </h1>

        {!failed && (
          <p className="mt-2 text-[13px] text-[#0A0A0A]/60">
            {results.length} {results.length === 1 ? 'product' : 'products'} found
          </p>
        )}

        {results.length ? (
          <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 lg:grid-cols-4 lg:gap-6">
            {results.map((product, index) => (
              <ProductCard key={product.id} product={product} variant="catalog" priority={index < 4} />
            ))}
          </div>
        ) : (
          <div className="mt-12 rounded-2xl border border-dashed border-ds-signal/30 bg-[#FFFFFF] px-6 py-16 text-center">
            <p className="text-[15px] text-[#0A0A0A]/70">
              {failed
                ? 'Search is temporarily unavailable. Please try again shortly.'
                : 'No products matched your search.'}
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-flex min-h-[48px] items-center rounded-md bg-[#0A0A0A] px-8 text-[13px] font-bold uppercase tracking-[0.16em] text-[#FFFFFF] transition hover:brightness-110"
            >
              Browse all products
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
