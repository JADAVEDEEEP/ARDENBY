'use client';

import { usePathname } from 'next/navigation';

import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { AnnouncementBar } from '@/components/layout/announcement-bar';
import { ScrollReveal } from '@/components/layout/scroll-reveal';
import { MobileBottomNav, hidesBottomNav } from '@/components/layout/mobile-bottom-nav';


export function SiteShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "";

  const isPrivateArea =
    pathname.startsWith('/admin') || pathname.startsWith('/superadmin');

  // Single product page only: no newsletter/footer (the footer contains the newsletter).
  const isProduct = pathname.startsWith('/product/');
  // Phones get a bottom nav on every page except those with their own bottom action bar (mobile-bottom-nav.tsx).
  const showBottomNav = !hidesBottomNav(pathname);

  if (isPrivateArea) {
    return <>{children}</>;
  }

  return (
    <>
      <div className="kv-site relative bg-kv-bg">
        <AnnouncementBar />
        <Navbar />
        <ScrollReveal />

        <main className="min-h-screen">
          {children}
        </main>

        {!isProduct && <Footer />}
        {/* Same black as the footer, so the bottom nav never covers the payment icons and no light strip shows. */}
        {showBottomNav && !isProduct && <div aria-hidden="true" className="h-14 bg-[#111111] lg:hidden" />}
        {showBottomNav && <MobileBottomNav pathname={pathname} />}
      </div>
    </>
  );
}
