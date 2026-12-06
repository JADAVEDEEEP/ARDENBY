'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Heart, Home, ShoppingBag, ShoppingCart, User } from 'lucide-react';

import { cn } from '@/lib/utils';
import { getCartCount, useCartStore } from '@/store/cart-store';
import { useWishlistStore } from '@/store/wishlist-store';

const ITEM =
  'chrome-focus relative flex min-h-[48px] min-w-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-full text-[13px] font-semibold transition-colors';

/** Floating glass bottom bar, mobile only (hidden md+). It hides while the cart
 *  drawer is open. The mobile menu drawer sits above it (z-[9900]) and toasts
 *  render at the top, so neither is covered. */
export function MobileShopBar({ variant = 'dark' }: { variant?: 'dark' | 'silver' }) {
  const pathname = usePathname() ?? "";
  const silver = variant === 'silver';
  const idle = silver ? 'text-white/90 hover:text-white' : 'text-kv-sub hover:text-kv-ink';
  const activeCls = silver
    ? 'bg-[#D5001C] text-white'
    : 'text-kv-ink';
  const cartOpen = useCartStore((s) => s.isOpen);
  const cartCount = useCartStore((s) => getCartCount(s.items));
  const wishlistCount = useWishlistStore((s) => s.items.length);

  // Counts come from persisted client stores; render them only after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (cartOpen) return null;

  const badge = (count: number) =>
    mounted && count > 0 ? (
      <span className="absolute right-2 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D5001C] px-1 text-[13px] font-bold leading-none text-white">
        {count}
      </span>
    ) : null;

  return (
    <nav
      aria-label="Shop bar"
      className={cn('fixed inset-x-3 bottom-3 md:hidden', silver ? 'chrome-scope z-[60]' : 'kv-light z-40')}
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div
        className={cn(
          'flex items-center gap-1 rounded-full px-2 py-2',
          silver ? 'shadow-[0_12px_40px_rgba(0,0,0,0.6)]' : '',
          silver
            ? 'border border-[#0A0A0A] bg-[#0A0A0A]'
            : 'border border-[#E5E5E5] bg-white'
        )}
      >
        <Link
          href="/"
          aria-current={pathname === '/' ? 'page' : undefined}
          className={cn(ITEM, pathname === '/' ? activeCls : idle)}
        >
          <Home className="h-[18px] w-[18px]" strokeWidth={1.6} />
          Home
        </Link>
        <Link
          href="/shop"
          aria-current={pathname === '/shop' ? 'page' : undefined}
          className={cn(ITEM, pathname === '/shop' && silver ? activeCls : idle)}
        >
          <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.6} />
          Shop
        </Link>
        <Link href="/wishlist" className={cn(ITEM, idle)}>
          <Heart className="h-[18px] w-[18px]" strokeWidth={1.6} />
          Wishlist
          {badge(wishlistCount)}
        </Link>
        <Link href="/cart" className={cn(ITEM, idle)}>
          <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={1.6} />
          Cart
          {badge(cartCount)}
        </Link>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('kovenik:open-account'))}
          className={cn(ITEM, idle)}
        >
          <User className="h-[18px] w-[18px]" strokeWidth={1.6} />
          Account
        </button>
      </div>
    </nav>
  );
}
