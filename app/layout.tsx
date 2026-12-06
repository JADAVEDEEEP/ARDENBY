import './globals.css';

import type { Metadata } from 'next';

import { inter, oswald } from './fonts';

import { Providers } from '@/components/providers';

import { SiteShell } from '@/components/layout/site-shell';
import { IS_STAGING, SITE_URL } from '@/lib/site';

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
  themeColor: '#0A0A0A',

  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      {
        url: '/image.png',
        type: 'image/png',
        sizes: '600x600',
      },
    ],
    shortcut: '/favicon.ico',
    apple: [
      {
        url: '/image.png',
        type: 'image/png',
        sizes: '512x512',
      },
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
    <html lang="en" className={`${inter.variable} ${oswald.variable}`}>
      <body className="bg-white font-sans text-[#0A0A0A]">
        <Providers>
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}