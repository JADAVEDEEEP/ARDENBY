'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { ClipboardList, Home, ShoppingBag, User } from 'lucide-react';

import { cn } from '@/lib/utils';
import { getCartCount, useCartStore } from '@/store/cart-store';

import { jakarta } from './jakarta-font';

/** Pages that pin their own action bar to the bottom on phones; the nav stays off them so the two never stack. */
export function hidesBottomNav(pathname: string) {
  return (
    pathname.startsWith('/product/') ||
    pathname.startsWith('/drops/') ||
    pathname === '/cart' ||
    pathname.startsWith('/checkout') ||
    pathname === '/wishlist'
  );
}

const openAccount = () => window.dispatchEvent(new Event('kovenik:open-account'));

/** White bottom nav docked to the screen edge, phones and tablets only (below lg). Hidden while the cart drawer is open. */
export function MobileBottomNav({ pathname }: { pathname: string }) {
  const cartOpen = useCartStore((s) => s.isOpen);
  const cartCount = useCartStore((s) => getCartCount(s.items));
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (cartOpen) return null;

  const onHome = pathname === '/';
  const onOrders = pathname.startsWith('/orders');
  const onProfile = pathname.startsWith('/profile');

  const item = 'relative flex h-full flex-col items-center justify-center gap-[3px] text-[10px] font-semibold';
  const tone = (active: boolean) =>
    active ? 'font-bold text-[#E10600]' : 'text-[#6E6E6E] hover:text-[#0B0B0B]';
  const bar = (active: boolean) =>
    active ? <span aria-hidden="true" className="absolute inset-x-4 top-0 h-[2px] bg-[#E10600]" /> : null;

  return (
    <nav
      aria-label="Main"
      className={cn(jakarta.variable, 'fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E5E5] bg-white lg:hidden')}
      style={{ paddingBottom: 'env(safe-area-inset-bottom)', fontFamily: 'var(--font-mh-body)' }}
    >
      <div className="mx-auto grid h-14 max-w-[480px] grid-cols-4">
        <Link href="/" aria-current={onHome ? 'page' : undefined} className={cn(item, tone(onHome))}>
          {bar(onHome)}
          <Home className="h-5 w-5" strokeWidth={onHome ? 2 : 1.8} />
          Home
        </Link>
        <Link href="/orders" aria-current={onOrders ? 'page' : undefined} className={cn(item, tone(onOrders))}>
          {bar(onOrders)}
          <ClipboardList className="h-5 w-5" strokeWidth={onOrders ? 2 : 1.8} />
          Orders
        </Link>
        <Link href="/cart" className={cn(item, tone(false))}>
          <span className="relative">
            <ShoppingBag className="h-5 w-5" strokeWidth={1.8} />
            {mounted && cartCount > 0 && (
              <span className="absolute -right-2.5 -top-2 flex h-4 min-w-[16px] items-center justify-center bg-[#E10600] px-1 text-[9px] font-bold leading-none text-white">
                {cartCount}
              </span>
            )}
          </span>
          Cart
        </Link>
        <button type="button" onClick={openAccount} className={cn(item, tone(onProfile))}>
          {bar(onProfile)}
          <User className="h-5 w-5" strokeWidth={onProfile ? 2 : 1.8} />
          Profile
        </button>
      </div>
    </nav>
  );
}
