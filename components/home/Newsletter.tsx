'use client';

import { ArrowRight, Loader2 } from 'lucide-react';
import Link from 'next/link';

import { NEWSLETTER_CONSENT_TEXT, useNewsletterSubscribe } from '@/hooks/use-newsletter-subscribe';

/**
 * Newsletter, inline at the top of the black footer: a big two-line heading on the left, and on the right a
 * white email box with the red Subscribe button inside it. Stacks on mobile.
 * Sign-up is double opt-in: joining only sends a confirmation email, and the address becomes a
 * subscriber when the visitor clicks the link in it. The success message never claims more.
 */
export function Newsletter() {
  const { email, setEmail, website, setWebsite, status, message, handleSubscribe } = useNewsletterSubscribe();
  const loading = status === 'loading';
  const hasError = status === 'error';

  return (
    <section aria-labelledby="home-newsletter" className="w-full text-white">
      <div className="grid w-full items-center gap-5 md:grid-cols-2 md:gap-7 md:gap-[clamp(32px,5vw,88px)]">
        <div
          role="heading"
          aria-level={2}
          id="home-newsletter"
          className="kv-condensed text-left text-[clamp(38px,12.5vw,58px)] uppercase leading-[0.92] tracking-[0.01em] text-white md:text-left md:text-[clamp(56px,5.6vw,88px)]"
        >
          Join the
          <br />
          Kovenik list<span className="text-[#D5001C]">.</span>
        </div>

        <form onSubmit={handleSubscribe} noValidate className="relative w-full md:max-w-[600px] md:justify-self-end">
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <div className="flex w-full items-center gap-2 border border-white bg-white p-1 max-md:!rounded-[10px] md:p-1.5 outline outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-150 focus-within:outline-white/60">
            <input
              id="newsletter-email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              placeholder="Enter your email address"
              autoComplete="email"
              maxLength={254}
              aria-invalid={hasError}
              aria-describedby="newsletter-feedback newsletter-consent"
              className="h-[42px] w-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-3 text-[16px] text-[#0A0A0A] outline-none placeholder:text-[#8A8A8A] disabled:cursor-not-allowed disabled:opacity-60 md:h-[52px]"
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
              className="group inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-none bg-[#D5001C] px-4 text-[12px] max-md:!rounded-[8px] md:h-[48px] md:gap-2 md:px-5 md:text-[13px] font-bold uppercase tracking-[0.1em] text-white transition-colors duration-150 hover:bg-[#A30016] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60 md:h-[52px] md:px-7 md:text-[14px]"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {loading ? 'Joining' : 'Subscribe'}
              {!loading && (
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
              )}
            </button>
          </div>

          <div id="newsletter-feedback" role={hasError ? 'alert' : 'status'} aria-live="polite">
            {message && (
              <p className="mt-4 text-[14px] font-semibold leading-5 !text-white">
                {hasError ? '⚠ ' : '✓ '}
                {message}
              </p>
            )}
          </div>
          <p id="newsletter-consent" className="mt-3 text-left text-[12px] leading-5 !text-white/55 md:text-left">
            {NEWSLETTER_CONSENT_TEXT}{' '}
            <Link
              href="/privacy"
              className="underline underline-offset-2 hover:!text-white hover:decoration-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Privacy Policy
            </Link>
          </p>
        </form>
      </div>
    </section>
  );
}
