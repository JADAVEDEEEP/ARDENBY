import Link from 'next/link';

import { KovenikWordmark } from '@/components/layout/kovenik-wordmark';

const SERIF = { fontFamily: 'var(--font-inter), system-ui, sans-serif' };

export default function NotFound() {
  return (
    <main
      className="flex min-h-[70vh] items-center bg-white justify-center px-4 py-24 text-center text-[#0A0A0A]"
    >
      <div>
        <div className="mb-6 flex justify-center">
          <KovenikWordmark height={64} />
        </div>
        <p className="text-[13px] font-semibold uppercase tracking-[0.3em] text-[#E10600]">
          Error 404
        </p>
        <h1 className="mt-4 text-[40px] leading-none sm:text-[60px]" style={SERIF}>
          This piece has moved on.
        </h1>
        <p className="mx-auto mt-6 max-w-md text-[15px] leading-7 text-[#0A0A0A]/65">
          The page you are looking for does not exist or is no longer available.
        </p>
        <Link
          href="/shop"
          className="mt-9 inline-flex min-h-[48px] items-center rounded-md bg-[#2A2A2A] px-8 text-[13px] font-bold uppercase tracking-[0.16em] text-[#FFFFFF]  transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E10600]/70"
        >
          Explore collections
        </Link>
      </div>
    </main>
  );
}
