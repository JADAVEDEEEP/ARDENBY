import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Container, Eyebrow } from '@/components/info/info-ui';

import { UnsubscribeClient } from './unsubscribe-client';

export const metadata: Metadata = {
  title: 'Unsubscribe | KOVENIK',
  robots: { index: false, follow: false },
};

export default function NewsletterUnsubscribePage() {
  return (
    <main className="bg-white py-16 text-[#0A0A0A] md:py-24">
      <Container className="max-w-[760px]">
        <Eyebrow>Newsletter</Eyebrow>
        <Suspense fallback={<p className="mt-6 text-[17px] text-[#6B6B6B]">Loading…</p>}>
          <UnsubscribeClient />
        </Suspense>
      </Container>
    </main>
  );
}
