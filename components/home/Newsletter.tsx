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
    <section aria-labelledby="home-newsletter" className="w-full bg-brand-grey-50 py-12 md:py-24">
      <div className="mx-auto w-full max-w-[1280px] px-4 md:px-6">
        <div className="grid w-full items-center gap-8 md:grid-cols-2 md:gap-16">
          <div>
            <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.2em] text-kv-gold-text md:text-[13px]">
              <Mail className="h-4 w-4" aria-hidden="true" /> Newsletter
            </p>
            <h2
              id="home-newsletter"
              className="mt-4 text-[30px] font-bold uppercase leading-[1.05] tracking-[0.03em] text-kv-ink md:text-[44px]"
            >
              Stay in the
              <br />
              inner circle
            </h2>
            <p className="mt-4 max-w-[420px] text-[15px] leading-[1.6] text-kv-sub md:text-[17px]">
              Get exclusive updates, new arrivals and limited-drop announcements.
            </p>
          </div>

          <form onSubmit={handleSubscribe} noValidate className="relative w-full">
            <label htmlFor="newsletter-email" className="mb-2 block text-[13px] font-bold uppercase tracking-[0.16em] text-kv-ink">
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
                className="h-[52px] min-w-0 flex-none border border-kv-ink/30 bg-white focus:shadow-[0_0_0_3px_rgba(10,10,10,0.12)] px-4 text-[16px] text-kv-ink outline-none transition-colors placeholder:text-kv-sub focus:border-kv-ink disabled:cursor-not-allowed disabled:bg-white/60 aria-[invalid=true]:border-[#E10600] sm:flex-1"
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
                className="inline-flex h-[52px] shrink-0 items-center justify-center gap-2 bg-kv-gold px-8 text-[14px] font-bold uppercase tracking-[0.1em] text-white transition duration-200 hover:brightness-90 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:brightness-100 md:text-[15px]"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Joining' : 'Join'}
              </button>
            </div>

            <div id="newsletter-feedback" role={hasError ? 'alert' : 'status'} aria-live="polite">
              {message && (
                <p
                  className={`mt-4 text-[14px] font-medium leading-5 md:text-[15px] ${
                    hasError ? 'text-[#E10600]' : 'text-[#1B6B3A]'
                  }`}
                >
                  {message}
                </p>
              )}
            </div>
            <p id="newsletter-consent" className="mt-4 text-[13px] leading-5 text-kv-sub md:text-[14px]">
              {NEWSLETTER_CONSENT_TEXT}{' '}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-kv-ink">
                Privacy Policy
              </Link>
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}
