import Link from 'next/link';
import { notFound } from 'next/navigation';

const content: Record<string, { title: string; text: string }> = {
  careers: { title: 'Careers', text: 'We are building a thoughtful fashion label. New opportunities will be posted here.' },
  press: { title: 'Press', text: 'For press enquiries, reach out to our support team.' },
  sustainability: { title: 'Sustainability', text: 'We focus on durable fabrics, considered production, and pieces designed to be worn often.' },
  admin: { title: 'Admin', text: 'The admin dashboard is available to authorized store staff.' },
};

const SERIF = { fontFamily: 'var(--font-inter), system-ui, sans-serif' };
const GOLD_SURFACE =
  "bg-[#2A2A2A] text-[#FFFFFF]";

export default function InformationalPage({ params }: { params: { slug: string[] } }) {
  const key = params.slug[params.slug.length - 1];
  const page = content[key];

  // Unknown addresses get a real 404 (see app/not-found.tsx).
  if (!page) notFound();

  return (
    <main
      className="min-h-[70vh] bg-white px-4 py-16 text-[#0A0A0A] sm:px-8 lg:py-24"
    >
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-1.5 w-1.5 rotate-45 bg-[#E10600]" />
          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#E10600]">
            KOVENIK
          </p>
        </div>

        <h1
          className="text-[36px] font-normal leading-[1.05] tracking-[-0.01em] sm:text-[52px]"
          style={SERIF}
        >
          {page.title}
        </h1>

        <div className="my-8 h-px w-24 bg-gradient-to-r from-[#E10600] to-transparent" />

        <p className="max-w-2xl text-[16px] leading-8 text-[#0A0A0A]/75">{page.text}</p>

        <Link
          href="/shop"
          className={"mt-8 inline-flex min-h-[48px] items-center rounded-lg px-8 text-[11px] font-bold uppercase tracking-[0.16em]  transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E10600]/70 " + GOLD_SURFACE}
        >
          Back to shop
        </Link>
      </div>
    </main>
  );
}
