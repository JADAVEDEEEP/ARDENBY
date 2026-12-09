// Redesign "fresh" type system (2026-12-09). Both families are self-hosted variable fonts (latin subset).
//   Anybody          : display. Variable width (50-150%) + weight 100-900. Headings run narrow + heavy, uppercase.
//   Instrument Sans  : body, UI, prices. Variable weight 400-700.
// Export names `inter` / `oswald` are kept so the layout and any leftover imports keep working;
// the CSS variables (--font-inter, --font-display) are what the site actually reads.
import localFont from 'next/font/local';

export const instrument = localFont({
  src: [{ path: './fonts/instrument-sans-var.woff2', weight: '400 700', style: 'normal' }],
  variable: '--font-inter',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

export const anybody = localFont({
  src: [{ path: './fonts/anybody-var.woff2', weight: '100 900', style: 'normal' }],
  variable: '--font-display',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '50% 150%' }],
  fallback: ['Impact', 'Arial Narrow', 'sans-serif'],
});

export const inter = instrument;
export const oswald = anybody;
