import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Container, Eyebrow } from '@/components/info/info-ui';

import { ConfirmClient } from './confirm-client';

export const metadata: Metadata = {
  title: 'Confirm your email | KOVENIK',
  robots: { index: false, follow: false },
};

export default function NewsletterConfirmPage() {
  return (
    <main className="bg-white py-16 text-[#0A0A0A] md:py-24">
      <Container className="max-w-[760px]">
        <Eyebrow>Newsletter</Eyebrow>
        <Suspense fallback={<p className="mt-6 text-[17px] text-[#2A2A2A]">Loading…</p>}>
          <ConfirmClient />
        </Suspense>
      </Container>
    </main>
  );
}
