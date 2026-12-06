"use client";

import { LogoChip } from '@/app/checkout/_components/payment-logos';
import type { LogoName } from '@/app/checkout/_components/payment-logos';
import { useState } from "react";

import Link from "next/link";
import { ChevronDown } from "lucide-react";

import { BUSINESS } from "@/lib/policy-facts";
import { cn } from "@/lib/utils";

import { KovenikWordmark } from "./kovenik-wordmark";
import { HAS_SOCIAL_LINKS, SocialLinks } from "./social-links";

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

/** Link column: an accordion below md (Help starts open), always open from md up. */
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
    <nav aria-label={title} className="min-w-0">
      <h3>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="pointer-events-none flex min-h-[28px] w-full cursor-default items-center justify-start whitespace-nowrap text-left text-[14px] font-extrabold uppercase tracking-[0.01em] text-white md:min-h-0 md:text-[18px] md:tracking-[0.1em] md:text-white"
        >
          {title}
          <ChevronDown
            className={cn("hidden h-4 w-4 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      </h3>
      <ul id={panelId} className="block pb-1 md:mt-4 md:pb-0">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="inline-flex min-h-[28px] items-center text-[13px] font-semibold leading-tight text-[#AAA] md:font-normal md:text-[#AAA] transition-colors duration-150 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:min-h-[44px] md:text-[16px]"
            >
              {link.label}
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
    <footer className="kv-flat kv-footer relative w-full overflow-x-hidden bg-kv-footer text-[#B5B5B5]">
      <style jsx global>{`
        [data-sonner-toaster] {
          --width: min(356px, calc(100vw - 32px));
        }
        [data-sonner-toast] {
          box-sizing: border-box !important;
          background: #FFFFFF !important;
          color: #2A2A2A !important;
          border: 1px solid rgba(255, 255, 255, 0.22) !important;
          border-radius: 16px !important;
          padding: 16px !important;
          font-family: var(--font-inter), Inter, Arial, system-ui, sans-serif !important;
          font-size: 13px !important;
          box-shadow: none !important;
          max-width: calc(100vw - 32px) !important;
        }
        [data-sonner-toast] [data-title] {
          color: #2A2A2A !important;
          font-weight: 500 !important;
        }
        [data-sonner-toast] [data-description] {
          color: #2A2A2A !important;
        }
        [data-sonner-toast] [data-icon] {
          color: #2A2A2A !important;
        }
        [data-sonner-toast] [data-button],
        [data-sonner-toast] [data-close-button] {
          background: #2A2A2A !important;
          color: #FFFFFF !important;
          border: 1px solid rgba(255, 255, 255, 0.22) !important;
        }
        /* Theme variables sonner reads for its default / success / info toasts. */
        [data-sonner-toaster],
        [data-sonner-toaster][data-sonner-theme] {
          --normal-bg: #FFFFFF;
          --normal-text: #2A2A2A;
          --normal-border: rgba(255, 255, 255, 0.22);
          --success-bg: #FFFFFF;
          --success-text: #2A2A2A;
          --success-border: rgba(255, 255, 255, 0.22);
          --info-bg: #FFFFFF;
          --info-text: #2A2A2A;
          --info-border: rgba(255, 255, 255, 0.22);
        }
        /* Same look with higher specificity, so a Toaster theme can't win. */
        [data-sonner-toaster] [data-sonner-toast][data-styled="true"] {
          background: #FFFFFF !important;
          color: #2A2A2A !important;
          border: 1px solid rgba(255, 255, 255, 0.22) !important;
          border-radius: 16px !important;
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
          color: #2A2A2A !important;
          border: 1px solid rgba(255, 255, 255, 0.22) !important;
          border-radius: 16px !important;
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

      <div className="mx-auto w-full max-w-[1280px] px-4 py-5 md:px-6 md:py-12">
        <div className="grid grid-cols-2 items-start gap-x-4 gap-y-5 md:grid-cols-4 md:gap-8">
          {footerColumns.map((col, i) => (
            <FooterColumn key={col.title} title={col.title} links={col.links} defaultOpen={i === 0} />
          ))}
        </div>

        <div className="mt-3 flex flex-col gap-3 border-t border-[#2A2A2A] pt-4 md:mt-8 md:gap-6 md:pt-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3 md:gap-4">
            <Link href="/" aria-label="Kovenik home" className="inline-block">
              <span className="block md:hidden"><KovenikWordmark size="sm" /></span>
              <span className="hidden md:block"><KovenikWordmark size="md" /></span>
            </Link>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B5B5B5] md:text-[14px]">Est. 2026 · India</span>
          </div>

          {HAS_SOCIAL_LINKS && (
            <div className="flex items-center gap-4">
              <span className="text-[13px] font-bold text-white md:text-[16px]">Follow Us:</span>
              <SocialLinks />
            </div>
          )}

          {/* Payment methods, at the far end of the brand row. Same logos as the checkout page. */}
          <div className="flex flex-wrap items-center justify-between gap-1 md:justify-start md:gap-3 [&>span]:h-6 [&>span]:!px-1 md:[&>span]:h-10 md:[&>span]:!px-2 max-md:[&_img]:!h-[11px] max-md:[&_img]:!w-auto" role="group" aria-label="Payment methods we accept">
            {PAYMENT_LOGOS.map((name) => (
              <LogoChip key={name} name={name} tall />
            ))}
          </div>
        </div>



        {/* Decorative brand wordmark: scales with the container, stays on one line at every width. */}
        <div aria-hidden="true" className="pointer-events-none mt-4 select-none md:mt-12">
          <svg
            viewBox="0 0 1000 170"
            preserveAspectRatio="xMidYMid meet"
            className="block h-auto w-full"
            focusable="false"
          >
            <text
              x="0"
              y="150"
              textLength="1000"
              lengthAdjust="spacingAndGlyphs"
              fill="#FFFFFF"
              fillOpacity="0.04"
              style={{
                fontFamily: "var(--font-inter), Inter, Arial, system-ui, sans-serif",
                fontWeight: 900,
                fontSize: 190,
              }}
            >
              KOVENIK
            </text>
          </svg>
        </div>

        <p className="mt-4 border-t border-[#2A2A2A] pt-4 text-center text-[12px] md:mt-8 md:pt-6 md:text-[14px] text-[#B5B5B5]">© 2026 KOVENIK. All rights reserved.</p>
      </div>
    </footer>
  );
}
