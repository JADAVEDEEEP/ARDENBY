'use client';

import { useEffect } from 'react';

import { usePathname } from 'next/navigation';

/**
 * Scroll reveal: sections and product cards fade up once as they enter the screen, with a slight stagger.
 *
 * Uses the Web Animations API, so it never writes attributes or classes onto React-rendered elements
 * (no hydration mismatches) and nothing is ever hidden by CSS: without JS, or before an element is
 * reached, content is simply visible. The animation only "fills backwards", so once it ends the element
 * is untouched and its own hover transforms keep working.
 *
 * - Skipped for prefers-reduced-motion and on checkout (nothing may delay payment).
 * - The hero is skipped: it has its own entrance. Elements already on screen at load are left alone.
 */
const TARGETS = 'main section, main article, main [data-reveal-item]';
const SKIP_PATHS = ['/checkout'];
const DURATION_MS = 400;
const STAGGER_MS = 70;
const STAGGER_CAP = 6;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

export function ScrollReveal() {
  const pathname = usePathname() ?? '';
  const skip = SKIP_PATHS.some((p) => pathname.startsWith(p));

  // Marks <html> as scripted so the .ds-reveal CSS hidden state only applies when JS can reveal it again.
  useEffect(() => {
    document.documentElement.classList.add('js');
  }, []);

  useEffect(() => {
    if (skip) return;
    if (typeof IntersectionObserver === 'undefined' || typeof Element.prototype.animate !== 'function') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) return;
    const main = document.querySelector('main');
    if (!main) return;

    const seen = new WeakSet<Element>();

    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          io.unobserve(el);
          const step = Math.min(i++, STAGGER_CAP);
          el.animate(
            [
              { opacity: 0, transform: 'translateY(24px)' },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: DURATION_MS, delay: step * STAGGER_MS, easing: EASE, fill: 'backwards' }
          );
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0 }
    );

    const register = (scope: ParentNode) => {
      const vh = window.innerHeight;
      scope.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        // The hero animates itself; nested sections move with their parent section.
        if (el.querySelector('.kv-hero-stage') || el.closest('.kv-hero-stage')) return;
        if (el.tagName === 'SECTION' && el.parentElement?.closest('section')) return;
        // Already on screen (or above it): leave it alone, it has been seen.
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.94 || r.width === 0) return;
        io.observe(el);
      });
    };

    // Wait a frame so the first paint (and hydration) settles before measuring.
    const raf = requestAnimationFrame(() => register(main));

    // Products and route content arrive later: pick up new nodes as they are added.
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          const el = n as HTMLElement;
          register(el.matches?.(TARGETS) ? el.parentElement ?? main : el);
        });
      }
    });
    mo.observe(main, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      mo.disconnect();
    };
  }, [skip, pathname]);

  return null;
}
