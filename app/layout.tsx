import './globals.css';
import './design-system.css';

import type { Metadata, Viewport } from 'next';

import { instrument, anybody, heroOswald } from './fonts';

import { Providers } from '@/components/providers';

import { SiteShell } from '@/components/layout/site-shell';
import { IS_STAGING, SITE_URL } from '@/lib/site';
import { API_URL } from '@/lib/api-url';

export const viewport: Viewport = { themeColor: '#0A0A0A' };

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  ...(IS_STAGING ? { robots: { index: false, follow: false } } : {}),

  title: "KOVENIK — Wear Beyond Ordinary | Premium Men's Clothing",

  description:
    "Shop KOVENIK premium oversized tees, graphic prints, hoodies, cargos and joggers. Discover KOVENIK — premium men's streetwear crafted for the bold.",

  keywords: [
    'KOVENIK',
    'KOVENIK clothing',
    'KOVENIK streetwear',
    'men clothing',
    'oversized t-shirts',
    'graphic tees',
    'hoodies',
    'cargo pants',
    'joggers',
    'premium fashion',
    'premium streetwear',
  ],

  applicationName: 'KOVENIK',

  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: '48x48' },
      { url: '/icon-32.png?v=2', type: 'image/png', sizes: '32x32' },
      { url: '/icon-192.png?v=2', type: 'image/png', sizes: '192x192' },
      { url: '/icon-512.png?v=2', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: '/favicon.ico?v=2',
    apple: [
      { url: '/apple-icon.png?v=2', type: 'image/png', sizes: '180x180' },
    ],
  },

  openGraph: {
    title: 'KOVENIK — Wear Beyond Ordinary',
    description:
      "Premium men's streetwear. Oversized tees, graphic prints, hoodies, cargos & more.",
    type: 'website',
    siteName: 'KOVENIK',
    locale: 'en_IN',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'KOVENIK: Wear Beyond Ordinary' }],
  },

  twitter: {
    card: 'summary_large_image',
    title: 'KOVENIK — Wear Beyond Ordinary',
    description: "Premium men's streetwear. Oversized tees, graphic prints, hoodies, cargos & more.",
    images: ['/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${instrument.variable} ${anybody.variable} ${heroOswald.variable}`}>
      <head>
        {/* Open the connections the home page needs first (API + image CDN) while the HTML is still parsing. */}
        <link rel="preconnect" href={API_URL} crossOrigin="anonymous" />
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
      </head>
      <body className="bg-ds-bone font-sans text-ds-ink">
        <Providers>
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}