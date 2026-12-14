// Display font for the mobile app-style home only (components/home/MobileHome.tsx). Body font: components/layout/jakarta-font.ts. Kept out of app/fonts.ts so
// the rest of the site does not preload them. Self-hosted latin subsets, downloaded from Google Fonts 2026-12-14.
import localFont from 'next/font/local';

export const bebas = localFont({
  src: [{ path: '../../app/fonts/bebas-neue-400.woff2', weight: '400', style: 'normal' }],
  variable: '--font-mh-display',
  display: 'swap',
  fallback: ['Impact', 'Arial Narrow', 'sans-serif'],
});
