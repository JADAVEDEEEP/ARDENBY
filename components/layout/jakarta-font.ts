// Plus Jakarta Sans: body font of the phone bottom nav (every page) and the mobile home block.
// Self-hosted latin subset, downloaded from Google Fonts 2026-12-14.
import localFont from 'next/font/local';

export const jakarta = localFont({
  src: [{ path: '../../app/fonts/plus-jakarta-sans-var.woff2', weight: '400 800', style: 'normal' }],
  variable: '--font-mh-body',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});
