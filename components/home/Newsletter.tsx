'use client';

import { Loader2, Mail } from 'lucide-react';
import Link from 'next/link';

import { NEWSLETTER_CONSENT_TEXT, useNewsletterSubscribe } from '@/hooks/use-newsletter-subscribe';

/**
 * Newsletter: a full-width row on light grey (#F5F5F5), so it stays distinct from the black membership block above and
 * the black footer below. Sign-up is double opt-in: joining only sends a confirmation email, and the
 * address becomes a subscriber when the visitor clicks the link in it. The success message never claims more.
 */
export function Newsletter() {
  const { email, setEmail, website, setWebsite, status, message, handleSubscribe } = useNewsletterSubscribe();
  const loading = status === 'loading';
  const hasError = status === 'error';

  return (
    <section aria-labelledby="home-newsletter" className="w-full bg-brand-grey-50 py-16 md:py-32">
      <div className="mx-auto w-full max-w-[1360px] px-4 md:px-10">
        <div className="grid w-full items-center gap-10 md:grid-cols-2 md:gap-20">
          <div>
            <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.24em] text-kv-gold-text md:text-[14px]">
              <Mail className="h-5 w-5" aria-hidden="true" /> Newsletter
            </p>
            <div
              role="heading"
              aria-level={2}
              id="home-newsletter"
              className="mt-5 text-[40px] font-extrabold uppercase leading-[1] tracking-[0.01em] text-kv-ink md:text-[72px]"
            >
              Get first
              <br />
              <span className="text-kv-gold">access</span>
            </div>
            <p className="mt-6 max-w-[480px] text-[16px] leading-[1.65] text-kv-sub md:text-[20px]">
              Get exclusive updates, new arrivals and limited-drop announcements.
            </p>
          </div>

          <form onSubmit={handleSubscribe} noValidate className="relative w-full overflow-hidden border-t-4 border-kv-gold bg-kv-ink p-6 shadow-[0_24px_60px_rgba(0,0,0,0.25)] md:p-10">
            <label htmlFor="newsletter-email" className="mb-3 block text-[13px] font-bold uppercase tracking-[0.16em] text-white md:text-[14px]">
              Email address
            </label>
            <div className="flex w-full flex-col gap-4 sm:flex-row">
              <input
                id="newsletter-email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                placeholder="you@example.com"
                autoComplete="email"
                maxLength={254}
                aria-invalid={hasError}
                aria-describedby="newsletter-feedback newsletter-consent"
                className="h-[56px] min-w-0 flex-none border border-white/25 bg-white/[0.06] focus:shadow-[0_0_0_3px_rgba(225,6,0,0.35)] px-5 text-[16px] md:h-[64px] md:text-[18px] text-white outline-none transition-colors placeholder:text-[#8A8A8A] focus:border-white disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-[#E10600] sm:flex-1"
              />
              {/* Honeypot: invisible to people and screen readers; bots fill it in. */}
              <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="newsletter-website">Website</label>
                <input
                  id="newsletter-website"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-[56px] shrink-0 items-center justify-center gap-2 bg-kv-gold px-10 text-[14px] md:h-[64px] md:px-12 font-bold uppercase tracking-[0.1em] text-white transition duration-200 hover:brightness-90 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:brightness-100 md:text-[15px]"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Joining' : 'Join'}
              </button>
            </div>

            <div id="newsletter-feedback" role={hasError ? 'alert' : 'status'} aria-live="polite">
              {message && (
                <p
                  className={`mt-4 text-[14px] font-medium leading-5 md:text-[15px] ${
                    hasError ? 'text-[#FF6B63]' : 'text-[#4ADE80]'
                  }`}
                >
                  {message}
                </p>
              )}
            </div>
            <p id="newsletter-consent" className="mt-5 text-[13px] leading-5 text-[#B5B5B5] md:text-[14px]">
              {NEWSLETTER_CONSENT_TEXT}{' '}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-white">
                Privacy Policy
              </Link>
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}
