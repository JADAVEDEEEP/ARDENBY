import Link from 'next/link';

import { cn } from '@/lib/utils';

interface SectionHeaderProps {
  id?: string;
  title: string;
  /** Optional right-hand link, e.g. VIEW ALL. */
  href?: string;
  linkLabel?: string;
  align?: 'center' | 'left' | 'left-mobile';
  className?: string;
  /** Extra classes for the h2, e.g. a different mobile size. */
  titleClassName?: string;
}

/** Section title: bold uppercase. Always centred; an optional link sits in the right column. */
export function SectionHeader({ id, title, href, linkLabel = 'View all', align = 'center', className, titleClassName }: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'mb-6 md:mb-8',
        align === 'left' ? 'flex items-center justify-between gap-2' : align === 'left-mobile' ? (href ? 'flex items-center justify-between gap-2 md:grid md:grid-cols-[1fr_auto_1fr]' : 'flex items-center justify-start md:justify-center') : href ? 'grid grid-cols-[1fr_auto_1fr] items-center gap-2' : 'flex items-center justify-center',
        className
      )}
    >
      {href && align !== 'left' && <span aria-hidden="true" className={align === 'left-mobile' ? 'hidden md:block' : undefined} />}
      <h2 id={id} className={cn('kv-section-title min-w-0 text-kv-ink', align === 'left' ? 'text-left' : align === 'left-mobile' ? 'text-left md:text-center' : 'text-center', titleClassName)}>
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          className="inline-flex min-h-[44px] items-center justify-self-end border-b border-kv-ink text-[13px] font-semibold uppercase tracking-[0.1em] text-kv-ink transition-colors hover:border-kv-gold-text hover:text-kv-gold-text"
        >
          {linkLabel}
        </Link>
      )}
    </div>
  );
}
