"use client";

import { LogoChip } from '@/app/checkout/_components/payment-logos';
import type { LogoName } from '@/app/checkout/_components/payment-logos';
import { useState } from "react";

import Link from "next/link";
import { Headphones, Mail, MessageCircle, Package, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { BUSINESS } from "@/lib/policy-facts";
import { cn } from "@/lib/utils";

import { SOCIAL_LINKS } from "./social-links";

/* "Spot us on" strip: always exactly 4 cells. Real social profiles first (only the ones configured in env),
   then the ways to reach us, so the row never has empty or dead cells. */
type SpotItem = { label: string; href: string; icon: ReactNode; external?: boolean };
const phoneDigits = (BUSINESS.supportPhone || "").replace(/\D/g, "");
const whatsapp = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits.length >= 11 ? phoneDigits : "";
const ICON = "h-5 w-5 shrink-0";
const SPOT_US: SpotItem[] = [
  ...SOCIAL_LINKS.map((s) => ({ label: s.label, href: s.href, icon: s.icon, external: true })),
  ...(whatsapp
    ? [{ label: "WhatsApp", href: `https://wa.me/${whatsapp}`, icon: <MessageCircle className={ICON} strokeWidth={1.8} />, external: true }]
    : []),
  { label: "Email us", href: `mailto:${BUSINESS.supportEmail}`, icon: <Mail className={ICON} strokeWidth={1.8} /> },
  { label: "Contact", href: "/contact", icon: <Headphones className={ICON} strokeWidth={1.8} /> },
  { label: "Track order", href: "/orders", icon: <Package className={ICON} strokeWidth={1.8} /> },
].slice(0, 4);

// Only the brand line and real collection names: no claims (shipping speed, origin) that are not confirmed.
const MARQUEE_WORDS = ["KOVENIK", "Wear beyond ordinary", "Apex Edition", "Epic Thread", "Kovenik Premium", "The Print Club"];

/* ================================================================
    FOOTER CONTENT
================================================================ */

const footerColumns = [
  {
    title: "Customer Support",
    links: [
      { label: "Contact Us", href: "/contact" },
      { label: "Track Order", href: "/orders" },
      { label: "Returns & Refunds", href: "/returns" },
      { label: "Shipping & Delivery", href: "/shipping" },
    ],
  },
  {
    title: "Help Center",
    links: [
      { label: "About Us", href: "/about" },
      { label: "FAQs", href: "/faqs" },
      { label: "Size Guide", href: "/size-guide" },
    ],
  },
  {
    title: "Categories",
    links: [
      { label: "Apex Edition", href: "/shop?category=apex-edition" },
      { label: "Epic Thread", href: "/shop?category=epic-thread" },
      { label: "Kovenik Premium", href: "/shop?category=ardenby-premium" },
      { label: "The Print Club", href: "/shop?category=the-print-club" },
      { label: "Top Wear", href: "/shop?category=top-wear" },
      { label: "Bottom Wear", href: "/shop?category=bottom-wear" },
    ],
  },
  {
    title: "More Info",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms & Conditions", href: "/terms" },
    ],
  },
];

/** Link column: a collapsed "+" accordion below md, always open from md up. */
function FooterColumn({
  title,
  links,
  defaultOpen = false,
}: {
  title: string;
  links: { label: string; href: string }[];
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `footer-${title.replace(/\s+/g, "-").toLowerCase()}`;

  return (
    <nav aria-label={title} className="min-w-0 border-b border-white/20 md:border-b-0">
      <h3>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="kv-condensed flex min-h-[52px] w-full items-center justify-between whitespace-nowrap text-left text-[16px] tracking-[0.08em] text-white md:pointer-events-none md:min-h-0 md:cursor-default md:justify-start md:text-[18px]"
        >
          {title}
          <Plus
            className={cn("h-5 w-5 transition-transform duration-200 md:hidden", open && "rotate-45")}
            aria-hidden="true"
          />
        </button>
      </h3>
      <ul id={panelId} className={cn("pb-3 md:mt-4 md:block md:pb-0", open ? "block" : "hidden")}>
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="kv-footer-link group/fl inline-flex min-h-[32px] items-center text-[13px] font-semibold uppercase leading-tight tracking-[0.06em] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:min-h-[36px] md:text-[14px]"
            >
              <span className="kv-nav-link">{link.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ================================================================
    FOOTER
================================================================ */

const PAYMENT_LOGOS: LogoName[] = ["razorpay", "gpay", "phonepe", "upi", "paytm", "visa", "mastercard", "rupay"];

export function Footer() {
  return (
    <footer className="kv-flat kv-footer relative flex w-full flex-col overflow-hidden !bg-[var(--red)] text-white md:block">
      <style jsx global>{`
        [data-sonner-toaster] {
          --width: min(356px, calc(100vw - 32px));
        }
        [data-sonner-toast] {
          box-sizing: border-box !important;
          background: #FFFFFF !important;
          color: #0A0A0A !important;
          border: 1px solid #E5E5E5 !important;
          border-radius: 0 !important;
          padding: 16px !important;
          font-family: var(--font-inter), Inter, Arial, system-ui, sans-serif !important;
          font-size: 14px !important;
          border-left: 4px solid var(--ds-signal) !important;
          box-shadow: 0 10px 24px rgba(10, 10, 10, 0.14) !important;
          max-width: calc(100vw - 32px) !important;
        }
        [data-sonner-toast] [data-title] {
          color: #0A0A0A !important;
          font-weight: 500 !important;
        }
        [data-sonner-toast] [data-description] {
          color: #0A0A0A !important;
        }
        [data-sonner-toast] [data-icon] {
          color: #0A0A0A !important;
        }
        [data-sonner-toast] [data-button],
        [data-sonner-toast] [data-close-button] {
          background: var(--ds-signal) !important;
          color: #FFFFFF !important;
          border: 1px solid #E5E5E5 !important;
        }
        /* Theme variables sonner reads for its default / success / info toasts. */
        [data-sonner-toaster],
        [data-sonner-toaster][data-sonner-theme] {
          --normal-bg: #FFFFFF;
          --normal-text: #0A0A0A;
          --normal-border: #E5E5E5;
          --success-bg: #FFFFFF;
          --success-text: #0A0A0A;
          --success-border: #E5E5E5;
          --info-bg: #FFFFFF;
          --info-text: #0A0A0A;
          --info-border: #E5E5E5;
        }
        /* Same look with higher specificity, so a Toaster theme can't win. */
        [data-sonner-toaster] [data-sonner-toast][data-styled="true"] {
          background: #FFFFFF !important;
          color: #0A0A0A !important;
          border: 1px solid #E5E5E5 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
        /* Keep top toasts below the sticky header (~165px mobile with the
           search + nav rows, ~125px desktop) so they never cover the logo
           or navigation. */
        [data-sonner-toaster][data-y-position="top"] {
          top: 172px !important;
        }
        @media (min-width: 1024px) {
          [data-sonner-toaster][data-y-position="top"] {
            top: 150px !important;
          }
        }
        /* Fallback if the wishlist toast comes from react-toastify. */
        .Toastify__toast {
          background: #FFFFFF !important;
          color: #0A0A0A !important;
          border: 1px solid #E5E5E5 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
          max-width: calc(100vw - 32px);
        }
        @media (min-width: 640px) {
          [data-sonner-toast] {
            width: fit-content !important;
            min-width: 240px;
          }
        }
      `}</style>

      <div className="order-1 mx-auto w-full max-w-[1280px] px-4 pt-10 md:px-6 md:pt-16">
        {/* 1. Brand line: big white condensed tagline, black "Shop now" with a hard black shadow. */}
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <p className="kv-condensed text-center text-[min(16vw,96px)] uppercase leading-[0.9] tracking-[0.02em] text-white md:text-left md:text-[64px]">
            Wear beyond
            <br />
            ordinary
          </p>
          <Link
            href="/shop"
            className="ds-btn ds-btn--signal kv-footer-cta !min-h-[56px] w-fit px-8 max-md:!hidden"
          >
            Shop the drop
          </Link>
        </div>

        {/* 2. "Spot us on": boxed cells with black borders, like a sticker strip. */}
        <p className="mt-10 text-[12px] font-bold uppercase tracking-[0.16em] text-white md:mt-14 md:text-[13px]">Spot us on</p>
        <div className="mt-3 grid grid-cols-2 border border-white/20 md:grid-cols-4">
          {SPOT_US.map((item, i) => (
            <a
              key={item.label}
              href={item.href}
              {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={cn(
                "kv-footer-cell flex min-h-[56px] items-center gap-3 px-4 text-[13px] font-bold uppercase tracking-[0.1em] md:min-h-[64px] md:px-6 md:text-[14px]",
                i % 2 === 1 && "border-l border-white/20",
                i >= 2 && "border-t border-white/20 md:border-t-0",
                i % 4 !== 0 && "md:border-l md:border-white/20",
              )}
            >
              {item.icon}
              {item.label}
            </a>
          ))}
        </div>

        {/* 3. Link columns. */}
        <div className="mt-8 grid grid-cols-1 items-start md:mt-14 md:grid-cols-4 md:gap-8">
          {footerColumns.map((col) => (
            <FooterColumn key={col.title} title={col.title} links={col.links} />
          ))}
        </div>
      </div>

      {/* Mobile: comes after the marquee (Veirdo-style order). Desktop: right under the link columns as before. */}
      <div className="order-3 mx-auto w-full max-w-[1280px] px-4 pb-6 md:px-6 md:pb-0">

        {/* 4. Est. line + payment methods (same logos as checkout), on a white rule. */}
        <div className="mt-6 flex flex-col gap-4 pt-0 md:mt-14 md:border-t md:border-white/20 md:pt-6 md:flex-row md:items-center md:justify-between">
          <span className="text-[12px] font-bold uppercase tracking-[0.16em] text-white md:text-[13px]">Est. 2026 · India · © 2026 KOVENIK</span>
          <div className="flex flex-wrap items-center gap-1.5 md:gap-2 [&>span]:border [&>span]:border-white/20 [&>span]:h-7 [&>span]:!px-1 md:[&>span]:h-8 md:[&>span]:!px-1.5 max-md:[&_img]:!h-[12px] max-md:[&_img]:!w-auto" role="group" aria-label="Payment methods we accept">
            {PAYMENT_LOGOS.map((name) => (
              <LogoChip key={name} name={name} small />
            ))}
          </div>
        </div>
      </div>

      {/* 5. Endless marquee on a black band: solid white words alternate with outlined ones, red stars between.
          The track holds the phrase list twice and slides by exactly half its width, so the loop has no seam.
          Pauses on hover; stands still for people who ask for reduced motion. */}
      <div aria-hidden="true" className="kv-footer-marquee order-2 mt-8 select-none overflow-hidden border-y border-white/15 !bg-[var(--red)] py-4 md:mt-14 md:py-6">
        <div className="kv-footer-marquee-track flex w-max">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center">
              {MARQUEE_WORDS.map((word, i) => (
                <span key={word} className="flex items-center">
                  <span
                    className={cn(
                      "kv-condensed whitespace-nowrap px-5 text-[44px] uppercase leading-none tracking-[0.02em] md:px-8 md:text-[88px]",
                      i % 2 === 0 ? "text-white" : "kv-footer-outline",
                    )}
                  >
                    {word}
                  </span>
                  <span className="text-[28px] leading-none text-ds-signal md:text-[52px]">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>    </footer>
  );
}
