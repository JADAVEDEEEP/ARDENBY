// KOVENIK type system (2027-01-01). Self-hosted latin subsets (SIL Open Font License).
//   Barlow Condensed 700/800 : brand text, hero and every heading (--font-display).
//   Inter 400-600            : navigation, buttons, products, prices, body (--font-inter).
// Inter is declared as 400-600 on purpose: any heavier weight asked for in old markup is capped at 600.
import localFont from 'next/font/local';

export const inter = localFont({
  src: [{ path: './fonts/inter-normal-100-900.woff2', weight: '400 600', style: 'normal' }],
  variable: '--font-inter',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

export const barlowCondensed = localFont({
  src: [
    { path: './fonts/barlow-condensed-700.woff2', weight: '700', style: 'normal' },
    { path: './fonts/barlow-condensed-800.woff2', weight: '800', style: 'normal' },
  ],
  variable: '--font-display',
  display: 'swap',
  fallback: ['Arial Narrow', 'Impact', 'sans-serif'],
});
