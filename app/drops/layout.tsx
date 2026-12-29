import type { Metadata } from 'next';

// Drop pages are not indexed and not in the sitemap.
export const metadata: Metadata = {
  title: 'Featured Drops',
  robots: { index: false, follow: false },
};

export default function DropsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
