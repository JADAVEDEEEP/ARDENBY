import type { Metadata } from 'next';

// Members-only pages: never indexed, never in the sitemap.
export const metadata: Metadata = {
  title: 'Featured Drops',
  robots: { index: false, follow: false },
};

export default function DropsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
