// Heading font for the home page membership section (MembershipBanner.tsx).
// Bree Serif Regular, latin subset, self-hosted (SIL Open Font License). The subset has no rupee sign, so prices stay in the body font.
import localFont from 'next/font/local';

export const membershipTitle = localFont({
  src: [{ path: '../../app/fonts/bree-serif-400.woff2', weight: '400', style: 'normal' }],
  display: 'swap',
  preload: false,
  fallback: ['Georgia', 'serif'],
});
