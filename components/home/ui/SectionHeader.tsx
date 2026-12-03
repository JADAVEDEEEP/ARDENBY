import Link from 'next/link';

import { cn } from '@/lib/utils';

interface SectionHeaderProps {
  id?: string;
  title: string;
  /** Optional right-hand link, e.g. VIEW ALL. */
  href?: string;
  linkLabel?: string;
  align?: 'center' | 'left';
  className?: string;
  /** Extra classes for the h2, e.g. a different mobile size. */
  titleClassName?: string;
}

/** Section title: bold uppercase. Centred on its own; with a link it sits left and the link goes right. */
export function SectionHeader({ id, title, href, linkLabel = 'View all', className, titleClassName }: SectionHeaderProps) {
  return (
    <div className={cn('mb-5 flex items-center gap-4 md:mb-6', href ? 'justify-between' : 'justify-center', className)}>
      <h2 id={id} className={cn('kv-section-title min-w-0 text-kv-ink', href ? 'text-left' : 'text-center', titleClassName)}>
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          className="inline-flex min-h-[40px] shrink-0 items-center border-b border-kv-ink text-[12px] font-semibold uppercase tracking-[0.1em] text-kv-ink transition-colors hover:border-kv-gold-text hover:text-kv-gold-text"
        >
          {linkLabel}
        </Link>
      )}
    </div>
  );
}
