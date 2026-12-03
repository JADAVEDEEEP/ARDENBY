// One font family for the whole site: Inter, self-hosted (latin subset) so the build never
// has to download it from Google, which made production builds on Vercel fail intermittently.
//
// The old display/serif families (Oswald, Bodoni, Lora, Archivo, Unbounded, Manrope) were removed.
// Their CSS variable names (--font-oswald and friends) still exist as aliases of Inter in
// globals.css, so any leftover reference resolves to Inter instead of breaking.
import localFont from 'next/font/local';

export const inter = localFont({
  src: [{ path: './fonts/inter-normal-100-900.woff2', weight: '100 900', style: 'normal' }],
  variable: '--font-inter',
  display: 'swap',
});

