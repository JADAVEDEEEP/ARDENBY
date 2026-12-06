'use client';

import { usePathname } from 'next/navigation';

import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { AnnouncementBar } from '@/components/layout/announcement-bar';
import { ScrollReveal } from '@/components/layout/scroll-reveal';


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
      </div>
    </>
  );
}
