// Two families, both self-hosted (latin subset) so the build never downloads fonts from Google,
// which made production builds on Vercel fail intermittently.
//   Inter  : body text, UI, prices (readable at small sizes).
//   Oswald : heavy condensed headings (streetwear display face). Exposed as --font-display.
//
// The other old families (Bodoni, Lora, Archivo, Unbounded, Manrope) stay unused. Their CSS variable
// names still exist as aliases in globals.css, so any leftover reference resolves instead of breaking.
import localFont from 'next/font/local';

export const inter = localFont({
  src: [{ path: './fonts/inter-normal-100-900.woff2', weight: '100 900', style: 'normal' }],
  variable: '--font-inter',
  display: 'swap',
});

export const oswald = localFont({
  src: [{ path: './fonts/oswald-normal-500-700.woff2', weight: '500 700', style: 'normal' }],
  variable: '--font-display',
  display: 'swap',
  fallback: ['Impact', 'Arial Narrow', 'sans-serif'],
});
