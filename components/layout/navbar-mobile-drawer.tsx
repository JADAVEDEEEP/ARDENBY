'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';

import Link from 'next/link';

import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Search, User, X } from 'lucide-react';

import { SafeImage } from '@/components/home/ui/SafeImage';
import { categoryImage, PRODUCT_FALLBACK_IMAGE } from '@/components/home/home-assets';
import { inCategory } from '@/components/shop/shop-filters';
import { useCategories } from '@/hooks/use-categories';
import type { StoreCategory } from '@/hooks/use-categories';
import { useHomeProducts } from '@/hooks/use-home-products';
import { prioritizeNewCollection } from '@/lib/new-collection';
import { cn } from '@/lib/utils';

import { KovenikWordmark } from './kovenik-wordmark';
import type { UserProfile } from './navbar';
import { HAS_SOCIAL_LINKS, SocialLinks } from './social-links';

type NavbarMobileDrawerProps = {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  handleSearchSubmit: (e: FormEvent) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  wishlistCount: number;
  handleOpenProfile: () => void;
  user: UserProfile | null;
};

type TabKey = 'top' | 'bottom' | 'plus';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'top', label: 'Top Wear' },
  { key: 'bottom', label: 'Bottom Wear' },
  { key: 'plus', label: 'Plus Size' },
];

/* Collection cards (swipe row). Images are the existing category photos. */
const COLLECTIONS = [
  { label: 'Apex Edition', href: '/shop?category=apex-edition', image: categoryImage('apex-edition') },
  { label: 'Epic Thread', href: '/shop?category=epic-thread', image: categoryImage('epic-thread') },
  { label: 'Kovenik Premium', href: '/shop?category=ardenby-premium', image: categoryImage('ardenby-premium') },
  { label: 'The Print Club', href: '/shop?category=the-print-club', image: categoryImage('the-print-club') },
  { label: 'Best Sellers', href: '/shop?collection=bestSeller', image: categoryImage('all-products') },
];

/* The Categories tiles are the store's real categories, fetched from the database (see useCategories).
   This only decides which categories lead for each tab; every category still appears. */
const ALL_PRODUCTS_SLUG = 'all-products';
const TAB_LEAD: Record<TabKey, string[]> = {
  top: ['top-wear', 'oversize-polo', 'oversize-round-neck', 'premium-round-neck'],
  bottom: ['bottom-wear', 'trousers'],
  plus: ['plus-size'],
};

const TOP_LINKS = [
  { label: 'Oversized Tees', href: '/shop?fit=Oversized' },
  { label: 'Graphic Tees', href: '/shop?category=epic-thread' },
  { label: 'Shirts', href: '/shop?category=top-wear' },
  { label: 'Hoodies', href: '/shop?fit=Hoodie' },
  { label: 'View all Top Wear', href: '/shop?category=top-wear' },
];

const BOTTOM_LINKS = [{ label: 'View all Bottom Wear', href: '/shop?category=bottom-wear' }];

const QUICK_LINKS = [
  { label: 'Track Order', href: '/orders' },
  { label: 'My Orders', href: '/orders' },
  { label: 'Wishlist', href: '/wishlist', badge: true },
  { label: 'Contact Us', href: '/contact' },
  { label: 'FAQs', href: '/faqs' },
  { label: 'Returns & Refunds', href: '/returns' },
] as const;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

const LINK_ROW =
  'flex min-h-[48px] items-center text-[16px] font-medium text-kv-ink hover:text-kv-gold-text';

function Accordion({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = `drawer-acc-${title.replace(/\s+/g, '-').toLowerCase()}`;
  return (
    <section className="border-b border-kv-line">
      <h3>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={id}
          className="flex min-h-[56px] w-full items-center justify-between px-6 text-left text-[20px] font-bold text-kv-ink"
        >
          {title}
          <ChevronDown className={cn('h-6 w-6 transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </button>
      </h3>
      <div id={id} hidden={!open} className="px-6 pb-6">
        {children}
      </div>
    </section>
  );
}

export function NavbarMobileDrawer({
  mobileOpen,
  setMobileOpen,
  wishlistCount,
  handleOpenProfile,
  user,
  handleSearchSubmit,
  searchQuery,
  setSearchQuery,
}: NavbarMobileDrawerProps) {
  const [tab, setTab] = useState<TabKey>('top');
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const cardsRef = useRef<HTMLUListElement>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const { products } = useHomeProducts();
  // The Plus Size tab appears once a Plus Size product exists.
  const plusSize = useMemo(() => inCategory(products, 'plus-size').length > 0, [products]);
  const tabs = useMemo(() => TABS.filter((t) => t.key !== 'plus' || plusSize), [plusSize]);
  const { categories } = useCategories();

  const close = useCallback(() => setMobileOpen(false), [setMobileOpen]);

  /* Scroll lock, focus in, and focus back on the hamburger when it closes. */
  useEffect(() => {
    if (!mobileOpen) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }, 50);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = previousOverflow;
      restoreRef.current?.focus();
    };
  }, [mobileOpen]);

  /* ESC closes. */
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen, close]);

  /* Keep Tab inside the drawer. */
  const trapTab = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return;
    const nodes = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
      (n) => n.offsetParent !== null
    );
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  /* Pagination dots follow the swipe row. */
  const updatePages = useCallback(() => {
    const el = cardsRef.current;
    if (!el) return;
    setPages(Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth - 0.05)));
    setPage(Math.round(el.scrollLeft / el.clientWidth));
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    const t = window.setTimeout(updatePages, 150);
    return () => window.clearTimeout(t);
  }, [mobileOpen, updatePages]);

  // One tile per real category. Each shows a real product photo from that category (the newest catalogue
  // products first), preferring a product no earlier tile used so the photos don't repeat.
  const tiles = useMemo(() => {
    const lead = TAB_LEAD[tab];
    const real = categories.filter((c) => c.slug !== ALL_PRODUCTS_SLUG);
    const ordered = [
      ...lead.map((slug) => real.find((c) => c.slug === slug)).filter((c): c is StoreCategory => Boolean(c)),
      ...real.filter((c) => !lead.includes(c.slug)),
    ];
    const used = new Set<string>();
    const out = ordered.map((c) => {
      const matches = prioritizeNewCollection(inCategory(products, c.slug)).filter((p) => p.images?.[0]);
      const product = matches.find((p) => !used.has(p.id)) ?? matches[0];
      if (product) used.add(product.id);
      return { id: c.slug, label: c.name, href: `/shop?category=${c.slug}`, image: product?.images[0] || categoryImage(c.slug), fallback: categoryImage(c.slug) };
    });
    const all = categories.find((c) => c.slug === ALL_PRODUCTS_SLUG);
    if (all || out.length) {
      const first = products.find((p) => p.images?.[0]);
      out.push({ id: 'all', label: 'All Products', href: '/shop', image: first?.images[0] || categoryImage('all-products'), fallback: categoryImage('all-products') });
    }
    return out;
  }, [tab, products, categories]);

  const bestSellerImage = products.find((p) => p.bestSeller && p.images?.[0])?.images[0];
  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  const openProfile = () => {
    close();
    handleOpenProfile();
  };

  return (
    <AnimatePresence>
      {mobileOpen && (
        <div className="fixed inset-0 z-[9900]">
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={close}
            aria-hidden="true"
            className="absolute inset-0 bg-black/50"
          />

          <motion.div
            key="panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            onKeyDown={trapTab}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="kv-flat kv-thin-scroll absolute inset-y-0 left-0 flex w-[88vw] max-w-[420px] flex-col overflow-y-auto bg-kv-bg md:w-[440px] md:max-w-none"
          >
            {/* a) header row */}
            <div className="relative flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E5] bg-white p-6 pr-[64px] text-[#0A0A0A]">
              <Link href="/" onClick={close} aria-label="Kovenik home" className="shrink-0">
                <KovenikWordmark size="sm" />
              </Link>

              {user ? (
                <button
                  type="button"
                  onClick={openProfile}
                  className="flex min-h-[48px] items-center gap-2 text-[16px] font-bold text-[#0A0A0A] hover:text-ds-signal"
                >
                  Hi, {firstName}
                  <User className="h-6 w-6" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openProfile}
                  className="kv-fill min-h-[48px] border-[1.5px] border-[#0A0A0A] px-6 text-[15px] font-bold text-[#0A0A0A] hover:border-ds-signal"
                >
                  LOG IN / REGISTER
                </button>
              )}

              <button
                type="button"
                data-autofocus
                onClick={close}
                aria-label="Close menu"
                className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center text-[#0A0A0A] hover:text-ds-signal"
              >
                <X className="h-7 w-7" strokeWidth={1.8} />
              </button>
            </div>

            {/* Search (phones: moved here from the header) */}
            <form
              role="search"
              onSubmit={(e) => {
                handleSearchSubmit(e);
                close();
              }}
              className="mx-4 mb-4 flex h-11 items-center gap-2 border-[1.5px] border-[#0A0A0A] pl-3 pr-1 lg:hidden"
            >
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products…"
                aria-label="Search KOVENIK"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-[#0A0A0A] outline-none placeholder:text-[#6B6B6B]"
              />
              <button type="submit" aria-label="Search" className="flex h-9 w-9 shrink-0 items-center justify-center text-[#0A0A0A] hover:text-ds-signal">
                <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
              </button>
            </form>

            {/* b) offer strip */}
            <p className="kv-condensed bg-kv-gold px-4 py-3 text-center text-[17px] leading-5 tracking-[0.04em] text-white">
              Get 10% off your first order — join the inner circle
            </p>

            {/* c) tabs */}
            <div role="tablist" aria-label="Departments" className="flex justify-evenly border-b border-kv-line px-2">
              {tabs.map((t) => {
                const active = t.key === tab;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.key)}
                    className={cn(
                      'kv-condensed relative min-h-[56px] whitespace-nowrap px-1 text-[20px] tracking-[0.04em]',
                      active ? 'text-kv-ink' : 'text-[#6B6B6B]'
                    )}
                  >
                    {t.label}
                    {active && <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-[3px] bg-kv-gold" />}
                  </button>
                );
              })}
            </div>

            {/* d) collection cards */}
            <div className="px-6 pb-1 pt-6">
              <ul
                ref={cardsRef}
                onScroll={updatePages}
                aria-label="Collections"
                className="kv-rail -mx-6 flex gap-4 overflow-x-auto px-6"
              >
                {COLLECTIONS.map((c) => (
                  <li key={c.label} className="w-[110px] shrink-0">
                    <Link href={c.href} onClick={close} className="block">
                      <span className="relative block h-[110px] w-[110px] overflow-hidden rounded-md bg-kv-img">
                        <SafeImage
                          src={c.label === 'Best Sellers' && bestSellerImage ? bestSellerImage : c.image}
                          fallback={PRODUCT_FALLBACK_IMAGE}
                          alt=""
                          fill
                          sizes="110px"
                          className="object-cover object-top"
                        />
                      </span>
                      <span className="mt-2 block text-[14px] font-bold leading-[1.25] text-kv-ink">{c.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <div className="mt-4 flex items-center justify-center" role="group" aria-label="Collection pages">
                  {Array.from({ length: pages }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-label={`Page ${i + 1} of ${pages}`}
                      aria-current={i === page}
                      onClick={() =>
                        cardsRef.current?.scrollTo({ left: i * cardsRef.current.clientWidth, behavior: 'smooth' })
                      }
                      className="flex h-6 w-6 items-center justify-center"
                    >
                      <span className={cn('block h-2 w-2 rounded-full', i === page ? 'bg-kv-ink' : 'bg-kv-line')} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* e) Shop All accordion */}
            <div className="mt-2 border-t border-kv-line">
              <Accordion title="Shop All" defaultOpen>
                <button
                  type="button"
                  onClick={() => setCategoriesOpen((v) => !v)}
                  aria-expanded={categoriesOpen}
                  className="flex min-h-[48px] w-full items-center justify-between text-left text-[17px] font-semibold text-kv-ink"
                >
                  Categories
                  <ChevronDown
                    className={cn('h-5 w-5 transition-transform', categoriesOpen && 'rotate-180')}
                    aria-hidden="true"
                  />
                </button>
                {categoriesOpen && (
                  <ul className="mt-2 grid grid-cols-3 gap-x-4 gap-y-6">
                    {tiles.map((t) => (
                      <li key={t.id}>
                        <Link href={t.href} onClick={close} className="block">
                          <span className="relative block aspect-[3/4] overflow-hidden rounded-md bg-kv-img">
                            <SafeImage
                              src={t.image}
                              fallback={t.fallback}
                              alt=""
                              fill
                              sizes="120px"
                              className="object-cover object-top"
                            />
                          </span>
                          <span className="mt-2 block text-[14px] font-semibold leading-[1.25] text-kv-ink">
                            {t.label}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Accordion>

              {/* f) more accordions */}
              <Accordion title="Collections">
                <ul>
                  {COLLECTIONS.map((c) => (
                    <li key={c.label}>
                      <Link href={c.href} onClick={close} className={LINK_ROW}>
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Accordion>
              <Accordion title="Top Wear">
                <ul>
                  {TOP_LINKS.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} onClick={close} className={LINK_ROW}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Accordion>
              <Accordion title="Bottom Wear">
                <ul>
                  {BOTTOM_LINKS.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} onClick={close} className={LINK_ROW}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Accordion>
            </div>

            {/* Sale: same row height as the accordions above, in red */}
            <h3 className="border-b border-kv-line">
              <Link href="/shop?sale=1" onClick={close} className="flex min-h-[56px] items-center px-6 text-[20px] font-bold text-ds-signal">
                Sale
              </Link>
            </h3>

            {/* g) quick links */}
            <ul className="mt-2">
              {QUICK_LINKS.map((l) => (
                <li key={l.label} className="border-b border-kv-line">
                  <Link
                    href={l.href}
                    onClick={close}
                    className="flex min-h-[52px] items-center justify-between px-6 text-[16px] font-medium text-kv-ink hover:text-kv-gold-text"
                  >
                    {l.label}
                    {'badge' in l && wishlistCount > 0 && (
                      <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-kv-gold px-2 text-[13px] font-bold text-white">
                        {wishlistCount}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>

            {/* h) follow us */}
            {HAS_SOCIAL_LINKS && (
              <div className="px-6 pb-8 pt-6">
                <p className="mb-4 text-[16px] font-bold text-kv-ink">Follow Us</p>
                <SocialLinks />
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
