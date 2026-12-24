"use client";

import { LogoChip } from '@/app/checkout/_components/payment-logos';
import type { LogoName } from '@/app/checkout/_components/payment-logos';
import { useState } from "react";

import Link from "next/link";
import { Headphones, Mail, MessageCircle, Package, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { Newsletter } from "@/components/home/Newsletter";
import { BUSINESS } from "@/lib/policy-facts";
import { cn } from "@/lib/utils";

import { SOCIAL_LINKS } from "./social-links";

/* "Spot us on" strip: always exactly 4 cells. Real social profiles first (only the ones configured in env),
   then the ways to reach us, so the row never has empty or dead cells. */
type SpotItem = { label: string; href: string; icon: ReactNode; external?: boolean };
/* Support WhatsApp: from env, else the store's own number, so the tile is there on every deploy. */
const phoneDigits = (BUSINESS.supportPhone || "8460246281").replace(/\D/g, "");
const whatsapp = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits.length >= 11 ? phoneDigits : "";
const ICON = "h-4 w-4 shrink-0 md:h-5 md:w-5";
const SPOT_US: SpotItem[] = [
  ...SOCIAL_LINKS.map((s) => ({ label: s.label, href: s.href, icon: s.icon, external: true })),
  { label: "Email us", href: `mailto:${BUSINESS.supportEmail}`, icon: <Mail className={ICON} strokeWidth={1.8} /> },
  { label: "Contact", href: "/contact", icon: <Headphones className={ICON} strokeWidth={1.8} /> },
  { label: "Track order", href: "/orders", icon: <Package className={ICON} strokeWidth={1.8} /> },
  // WhatsApp sits next to Track order (bottom-right cell on phones).
  ...(whatsapp
    ? [{ label: "WhatsApp", href: `https://wa.me/${whatsapp}`, icon: <MessageCircle className={ICON} strokeWidth={1.8} />, external: true }]
    : []),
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
          className="flex min-h-[46px] w-full items-center justify-between whitespace-nowrap text-left text-[11px] font-bold uppercase tracking-[0.16em] text-white md:pointer-events-none md:min-h-0 md:cursor-default md:justify-start md:text-[13px]"
        >
          {title}
          <Plus
            className={cn("h-4 w-4 transition-transform duration-200 md:hidden", open && "rotate-45")}
            aria-hidden="true"
          />
        </button>
      </h3>
      <ul id={panelId} className={cn("pb-4 md:mt-5 md:block md:space-y-1 md:pb-0", open ? "block" : "hidden")}>
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="kv-footer-link group/fl inline-flex min-h-[36px] items-center text-[15px] font-medium leading-snug transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:min-h-[32px]"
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

const PAYMENT_LOGOS: LogoName[] = ["razorpay", "gpay", "phonepe", "upi", "paytm", "visa", "mastercard"];

export function Footer() {
  return (
    <footer className="kv-flat kv-footer relative flex w-full flex-col overflow-hidden !bg-[#0E0E0E] text-white md:block">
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

      <div className="order-1 w-full px-5 sm:px-8 md:px-[clamp(32px,5vw,96px)] pt-12 md:pt-16">
        {/* 1. Newsletter inline at the top: big heading left, email box with the button inside it on the right. */}
        <Newsletter />

        {/* 2. "Connect with us": four equal cells in one hairline-framed row on every screen (phones too), under a divider.
            Phones stack icon over a small label that may wrap to two lines, so "Track order" never gets cut off. */}
        <div className="mt-9 md:mt-16 md:border-t md:border-white/10 md:pt-12">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white md:text-[13px]">Connect with us</p>
        <div className="mt-3 grid grid-cols-2 overflow-hidden border border-white/20 max-md:!rounded-[10px] md:mt-4 md:grid-cols-4 md:border-white/15">
          {SPOT_US.map((item, i) => (
            <a
              key={item.label}
              href={item.href}
              {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={cn(
                "kv-footer-cell flex min-h-[46px] min-w-0 items-center gap-2.5 whitespace-nowrap px-3 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white md:min-h-[68px] md:gap-3.5 md:px-6 md:text-[13px] md:tracking-[0.12em]",
                i % 2 === 1 && "border-l border-white/20 md:border-white/15",
                i >= 2 && "border-t border-white/20 md:border-t-0",
                i === 2 && "md:border-l md:border-white/15",
              )}
            >
              {item.icon}
              {item.label}
            </a>
          ))}
        </div>
        </div>

        {/* 3. Link columns. */}
        <div className="mt-5 grid grid-cols-1 items-start md:mt-14 md:grid-cols-4 md:gap-10">
          {footerColumns.map((col) => (
            <FooterColumn key={col.title} title={col.title} links={col.links} />
          ))}
        </div>
      </div>

      {/* Mobile: comes after the marquee (Veirdo-style order). Desktop: right under the link columns as before. */}
      <div className="order-3 w-full px-5 sm:px-8 md:px-[clamp(32px,5vw,96px)] pb-6 md:pb-0">

        {/* 4. Est. line + payment methods (same logos as checkout), on a white rule. */}
        <div className="mt-6 flex flex-col gap-4 pt-0 md:mt-14 md:border-t md:border-white/10 md:py-7 md:flex-row md:items-center md:justify-between">
          <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/85">Est. 2026 · India · © 2026 KOVENIK</span>
          {/* Logos straight on the black in their own brand colours, no white boxes (vector, so they stay sharp). */}
          <div className="flex w-full items-center justify-between gap-2 md:w-auto md:justify-end md:gap-x-5" role="group" aria-label="Payment methods we accept">
            {PAYMENT_LOGOS.map((name) => (
              <LogoChip key={name} name={name} small bare />
            ))}
          </div>
        </div>
      </div>

      {/* 5. Endless marquee on a black band: solid white words alternate with outlined ones, red stars between.
          The track holds the phrase list twice and slides by exactly half its width, so the loop has no seam.
          Pauses on hover; stands still for people who ask for reduced motion. */}
      <div aria-hidden="true" className="kv-footer-marquee order-2 mt-8 select-none overflow-hidden border-y border-white/10 !bg-[#0E0E0E] py-4 md:mt-0 md:py-6">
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
                  <span className="text-[28px] leading-none text-[#D5001C] md:text-[52px]">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>    </footer>
  );
}
