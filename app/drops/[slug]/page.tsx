'use client';

import { ProductView } from '@/app/product/[slug]/product-view';

/** A Featured Drop: the full product page, open to everyone while the drop is live. */
export default function DropPage() {
  return <ProductView drop />;
}
