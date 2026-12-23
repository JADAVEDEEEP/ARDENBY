'use client';

import { ProductView } from '@/app/product/[slug]/product-view';

/** A members-only Featured Drop: the full product page; the API decides access (guests get "not found"). */
export default function DropPage() {
  return <ProductView drop />;
}
