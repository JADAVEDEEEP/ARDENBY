'use client';

import { Loader2 } from 'lucide-react';
import Link from 'next/link';

import { NEWSLETTER_CONSENT_TEXT, useNewsletterSubscribe } from '@/hooks/use-newsletter-subscribe';

/**
 * Newsletter: a plain white row with a hairline on top. Heading on the left, form on the right on desktop;
 * one column on mobile. Sign-up is double opt-in: joining only sends a confirmation email, and the
 * address becomes a subscriber when the visitor clicks the link in it. The success message never claims more.
 */
export function Newsletter() {
  const { email, setEmail, website, setWebsite, status, message, handleSubscribe } = useNewsletterSubscribe();
  const loading = status === 'loading';
  const hasError = status === 'error';

  return (
    <section aria-labelledby="home-newsletter" className="w-full border-t border-[#DCDCDC] bg-white py-12 md:py-[72px]">
      <div className="mx-auto w-full max-w-[1360px] px-4 md:px-10">
        <div className="grid w-full items-center gap-8 md:grid-cols-2 md:gap-20">
          <div>
            <div
              role="heading"
              aria-level={2}
              id="home-newsletter"
              className="kv-condensed whitespace-nowrap text-[40px] leading-none text-[#0A0A0A]"
            >
              Get first access
            </div>
            <p className="mt-3 text-[16px] leading-[1.5] text-[#4A4A4A]">New arrivals and limited drops, by email</p>
          </div>

          <form onSubmit={handleSubscribe} noValidate className="relative w-full md:max-w-[480px] md:justify-self-end">
            <label htmlFor="newsletter-email" className="mb-2 block text-[14px] font-medium text-[#0A0A0A]">
              Email address
            </label>
            <div className="flex w-full flex-col md:flex-row">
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
                className="h-[52px] w-full min-w-0 rounded-none border border-[#0A0A0A] bg-white px-4 text-[16px] text-[#0A0A0A] outline-none placeholder:text-[#6B6B6B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-[#B3261E] md:flex-1"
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
                className="inline-flex h-[52px] w-full shrink-0 items-center justify-center gap-2 rounded-none bg-[#0A0A0A] px-8 text-[15px] font-semibold text-white transition-colors duration-150 hover:bg-[#D92B16] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Joining' : 'Join'}
              </button>
            </div>

            <div id="newsletter-feedback" role={hasError ? 'alert' : 'status'} aria-live="polite">
              {message && (
                <p className={`mt-3 text-[14px] font-medium leading-5 ${hasError ? 'text-[#B3261E]' : 'text-[#15803D]'}`}>
                  {message}
                </p>
              )}
            </div>
            <p id="newsletter-consent" className="mt-3 text-[13px] leading-5 text-[#636363]">
              {NEWSLETTER_CONSENT_TEXT}{' '}
              <Link
                href="/privacy"
                className="underline underline-offset-2 hover:text-[#0A0A0A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
              >
                Privacy Policy
              </Link>
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}
