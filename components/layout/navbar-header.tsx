'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { FormEvent } from 'react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Heart, Menu, Search, ShoppingCart, User, X } from 'lucide-react';

import { usePlusSizeAvailable } from '@/hooks/use-plus-size';

import { KovenikWordmark } from './kovenik-wordmark';
import { NavbarMega } from './navbar-mega';
import type { UserProfile } from './navbar';
import { CATEGORY_LINKS, COLLECTION_LINKS, PRIMARY_LINKS } from './navbar-links';

type NavbarHeaderProps = {
  setMobileOpen: (open: boolean) => void;
  megaOpen: boolean;
  setMegaOpen: (open: boolean) => void;
  handleSearchSubmit: (e: FormEvent) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  handleOpenProfile: () => void;
  user: UserProfile | null;
  wishlistCount: number;
  cartCount: number;
  openCart: () => void;
  closeCart?: () => void;
};

/** Desktop: New In, Collections and Best Sellers sit left of the logo. Shop All and the departments live in the menu. */
const DESKTOP_NAV_KEYS = ['new', 'collections', 'best'];
const desktopLinks = PRIMARY_LINKS.filter((l) => DESKTOP_NAV_KEYS.includes(l.key));

/* White header: black icons, red on hover. */
const ICON_BTN =
  'relative flex h-11 w-11 shrink-0 items-center justify-center text-[#0A0A0A] transition-colors duration-200 hover:text-ds-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#0A0A0A]';
const BADGE =
  'kv-round absolute right-0.5 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-kv-gold px-1 text-[10px] font-bold leading-none text-white';

/* Reports ?category= / ?collection=. Isolated in a Suspense boundary so
 * useSearchParams never forces the rest of the app into client rendering. */
function ParamReporter({ onChange }: { onChange: (category: string | null, collection: string | null, sort: string | null) => void }) {
  const params = useSearchParams();
  const category = params.get('category');
  const collection = params.get('collection');
  const sort = params.get('sort');
  useEffect(() => {
    onChange(category, collection, sort);
  }, [category, collection, sort, onChange]);
  return null;
}

export function NavbarHeader({
  setMobileOpen,
  handleSearchSubmit,
  searchQuery,
  setSearchQuery,
  handleOpenProfile,
  user,
  wishlistCount,
  cartCount,
  openCart,
  closeCart,
}: NavbarHeaderProps) {
  const pathname = usePathname() ?? '';
  const [category, setCategory] = useState<string | null>(null);
  const [collection, setCollection] = useState<string | null>(null);
  const [sort, setSort] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Hairline border always; a light blur once the page has scrolled.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const plusSize = usePlusSizeAvailable();

  // Cart icon bounces when the count goes up (not on first load). Remounting the icon restarts the animation.
  const [cartBump, setCartBump] = useState(0);
  const prevCart = useRef<number | null>(null);
  useEffect(() => {
    if (!mounted) return;
    if (prevCart.current !== null && cartCount > prevCart.current) setCartBump((b) => b + 1);
    prevCart.current = cartCount;
  }, [cartCount, mounted]);

  // Phone search bar, opened by the search icon beside the heart.
  const [searchOpen, setSearchOpen] = useState(false);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const toggleSearch = () => {
    // Rendered synchronously so the focus happens inside the tap; iOS only opens the keyboard then.
    flushSync(() => setSearchOpen((open) => !open));
    mobileSearchRef.current?.querySelector('input')?.focus();
  };
  useEffect(() => setSearchOpen(false), [pathname]);

  const onShop = pathname === '/shop';
  const activeKey = (key: string) => {
    if (!onShop) return false;
    if (key === 'best') return collection === 'bestSeller';
    if (key === 'new') return sort === 'new' && !category;
    if (key === 'shop') return !category && !collection && sort !== 'new';
    return category === key;
  };

  const searchForm = (idSuffix: string) => (
    <form
      onSubmit={handleSearchSubmit}
      role="search"
      className="kv-round flex h-11 w-full items-center gap-2 border border-[#6B6B6B] bg-white pl-5 pr-1.5 transition-[border-color,box-shadow] duration-200 hover:border-[#0A0A0A] focus-within:border-[#0A0A0A] focus-within:shadow-[0_2px_10px_rgba(10,10,10,0.16)] lg:h-9"
    >
      <input
        id={`site-search-${idSuffix}`}
        type="search"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search products…"
        aria-label="Search KOVENIK"
        autoComplete="off"
        className="h-9 lg:h-8 min-w-0 flex-1 bg-transparent text-[16px] text-[#0A0A0A] outline-none focus-visible:!outline-none focus-visible:!shadow-none placeholder:text-[#6B6B6B]"
      />
      <button type="submit" aria-label="Search" className="kv-round flex h-9 w-9 lg:h-8 lg:w-8 shrink-0 items-center justify-center text-[#0A0A0A] hover:text-ds-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0A0A0A]">
        <Search className="h-[18px] w-[18px]" strokeWidth={1.4} />
      </button>
    </form>
  );

  const iconButtons = (withAccount: boolean) => (
    <>
      {withAccount && (
        <button type="button" onClick={handleOpenProfile} aria-label={user ? 'My profile' : 'Login'} className={ICON_BTN}>
          <User className="h-[22px] w-[22px]" strokeWidth={1.4} />
        </button>
      )}
      <Link
        href="/wishlist"
        aria-label={mounted && wishlistCount > 0 ? `Wishlist, ${wishlistCount} ${wishlistCount === 1 ? 'item' : 'items'}` : 'Wishlist'}
        className={ICON_BTN}
      >
        <Heart className="h-[22px] w-[22px]" strokeWidth={1.4} />
        {mounted && wishlistCount > 0 && <span aria-hidden="true" className={BADGE}>{wishlistCount > 99 ? '99+' : wishlistCount}</span>}
      </Link>
      <button
        type="button"
        onClick={() => {
          closeCart?.();
          openCart();
        }}
        aria-label={mounted && cartCount > 0 ? `Shopping cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : 'Shopping cart'}
        aria-haspopup="dialog"
        className={ICON_BTN}
      >
        <ShoppingCart key={cartBump} className={cartBump > 0 ? 'kv-cart-bounce h-[22px] w-[22px]' : 'h-[22px] w-[22px]'} strokeWidth={1.4} />
        {mounted && cartCount > 0 && <span aria-hidden="true" className={BADGE}>{cartCount > 99 ? '99+' : cartCount}</span>}
      </button>
    </>
  );

  const hamburger = (
    <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open menu" className={ICON_BTN}>
      <Menu className="h-6 w-6" strokeWidth={1.4} />
    </button>
  );

  const logo = (height: number) => (
    <Link href="/" aria-label="Kovenik home" className="block shrink-0">
      <KovenikWordmark height={height} />
    </Link>
  );

  return (
    <>
      <Suspense fallback={null}>
        <ParamReporter
          onChange={(c, col, so) => {
            setCategory(c);
            setCollection(col);
            setSort(so);
          }}
        />
      </Suspense>

      <header data-scrolled={scrolled} className="kv-flat kv-header sticky top-0 z-[100] w-full max-w-[100vw] bg-white text-[#0A0A0A]">
        {/* ===================== DESKTOP ===================== */}
        <div className="hidden lg:block">
          <div className="kv-gutter grid h-[56px] w-full grid-cols-[1fr_auto_1fr] items-center">
            <div className="flex h-full items-center gap-1 min-[1100px]:gap-2 xl:gap-6">
              {hamburger}
              <NavbarMega
                links={desktopLinks}
                isActive={activeKey}
                collectionsActive={onShop && [...COLLECTION_LINKS, ...CATEGORY_LINKS].some((c) => c.slug === category)}
              />
            </div>

            {/* Both side columns are equal (1fr), so the logo sits exactly at the viewport centre. The grid never
                shrinks a side column below its content, so a crowded width pushes the logo aside instead of overlapping. */}
            <div className="justify-self-center">
              <span className="block xl:hidden">{logo(42)}</span>
              <span className="hidden xl:block">{logo(46)}</span>
            </div>

            <div className="flex items-center gap-1 justify-self-end">
              <div className="mr-2 w-[150px] xl:mr-4 xl:w-[280px]">{searchForm('d')}</div>
              {iconButtons(true)}
            </div>
          </div>
        </div>

        {/* ===================== MOBILE / TABLET ===================== */}
        <div className="lg:hidden">
          {/* Phones/tablets: menu and logo on the left, icons on the right. The search icon opens a bar below. */}
          <div className="flex h-[56px] items-center justify-between px-3">
            <div className="flex min-w-0 items-center gap-1">
              {hamburger}
              {logo(36)}
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={toggleSearch} aria-label="Search" aria-expanded={searchOpen} className={ICON_BTN}>
                <Search className="h-[22px] w-[22px]" strokeWidth={1.4} />
              </button>
              {iconButtons(false)}
            </div>
          </div>
          {searchOpen && (
            <div
              ref={mobileSearchRef}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchOpen(false);
              }}
              onSubmit={() => {
                if (searchQuery.trim()) setSearchOpen(false);
              }}
              className="absolute inset-x-0 top-full flex items-center gap-1 border-b border-[#E5E5E5] bg-white py-2 pl-4 pr-2"
            >
              {searchForm('m')}
              <button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search" className={ICON_BTN}>
                <X className="h-[22px] w-[22px]" strokeWidth={1.4} />
              </button>
            </div>
          )}
        </div>
      </header>
    </>
  );
}
