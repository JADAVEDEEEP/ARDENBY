// Title font for the New Arrivals, Collections and Shop by category titles on the home page (ProductRail.tsx, CollectionGrid.tsx, ExploreCategory.tsx; tablet and desktop).
// Source Sans 3 Bold, latin subset, self-hosted (SIL Open Font License).
import localFont from 'next/font/local';

export const railTitle = localFont({
  src: [{ path: '../../app/fonts/source-sans-3-700.woff2', weight: '700', style: 'normal' }],
  variable: '--font-rail-title',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'Segoe UI', 'sans-serif'],
});
