'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { cdnImage } from '@/lib/cdn-image';
import { formatINR } from '@/lib/format';
import type { Product } from '@/types';

import s from './spotlight.module.css';

/**
 * The pinned "Spotlight" scene, in the style of kovenik-drop.html.
 * About 3 screens of scroll: a black box with the KOVENIK logo splits open, the product card comes out and grows,
 * a big grey KOVENIK slides behind it, then the card turns as you scroll:
 *   - with a back image from the API: front to back (two faces, a real 180 degree turn);
 *   - without one: a slow tilt left, right and back to straight.
 * Only transform and opacity are animated. Reduced motion: no pin, no box, the card and details sit still.
 */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** 0 to 1 between a and b, eased in and out (smoothstep). */
const seg = (p: number, a: number, b: number) => {
  const t = clamp((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function src(url: string, w: number) {
  return cdnImage(url, w);
}

function Face({ url, alt, back, children }: { url: string; alt: string; back?: boolean; children?: ReactNode }) {
  return (
    <div className={back ? `${s.face} ${s.back}` : s.face}>
      {/* Plain img: the Cloudinary URL already asks for the right size and format. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src(url, 900)}
        srcSet={`${src(url, 600)} 600w, ${src(url, 900)} 900w, ${src(url, 1200)} 1200w`}
        sizes="(min-width: 768px) 600px, 84vw"
        alt={alt}
        width={900}
        height={1200}
        decoding="async"
        draggable={false}
      />
      {children}
    </div>
  );
}

export type SpotlightItem = { product: Product; href: string };

export default function SpotlightStage({
  items,
  eyebrow = 'Spotlight',
}: {
  items: SpotlightItem[];
  eyebrow?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const [calm, setCalm] = useState(false);
  const [frontIdx, setFrontIdx] = useState(0);

  const count = items.length;
  const { product, href } = items[Math.min(frontIdx, count - 1)];
  const titleId = 'home-spotlight';
  const onSale = product.mrp > product.price;
  // More drops, more scroll: about half a screen per drop on top of the opening.
  const scrollScreens = count > 1 ? 2 + count * 0.5 : 3;

  // Reduced motion: read once, and follow the setting if it changes.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setCalm(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Keep the pinned screen between the sticky header and (on phones/tablets) the bottom nav.
  useEffect(() => {
    const el = root.current;
    const header = document.querySelector<HTMLElement>('header.kv-header');
    if (!el) return;
    const set = () => el.style.setProperty('--fd-top', `${header?.offsetHeight ?? 0}px`);
    set();
    if (!header || !('ResizeObserver' in window)) return;
    const ro = new ResizeObserver(set);
    ro.observe(header);
    return () => ro.disconnect();
  }, []);

  // Scroll timeline. Runs only while the section is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (calm) {
      // Drop any positions left by the animation (the setting can change while the page is open).
      el.querySelectorAll<HTMLElement>('[data-fd]').forEach((n) => n.removeAttribute('style'));
      return;
    }
    const q = <T extends HTMLElement>(k: string) => el.querySelector<T>(`[data-fd="${k}"]`)!;
    const lid = q('lid');
    const base = q('base');
    const card = q('card');
    const slots = Array.from(el.querySelectorAll<HTMLElement>('[data-fd="slot"]'));
    const n = slots.length;
    const step = (Math.PI * 2) / Math.max(n, 1);
    let radius = 0;
    let shown = -1;
    const measure = () => {
      const stage = el.firstElementChild as HTMLElement;
      const itemW = stage.offsetHeight * 0.6 * (2 / 3); // cut-outs are 2:3
      radius = n > 1 ? Math.min(stage.offsetWidth * 0.36, itemW * 2.3) : 0;
    };
    measure();
    window.addEventListener('resize', measure);
    const big = q('big');
    const floor = el.querySelector<HTMLElement>('[data-fd="floor"]');
    const info = q('info');
    const bar = q('bar');
    const hint = q('hint');

    let raf = 0;
    let p = -1;
    let last = -9;
    let running = false;

    const target = () => {
      const r = el.getBoundingClientRect();
      const stage = el.firstElementChild as HTMLElement;
      const range = el.offsetHeight - stage.offsetHeight;
      return range > 0 ? clamp(-r.top / range) : 0;
    };

    const paint = (v: number) => {
      const o = seg(v, 0.02, 0.22); // box opens
      lid.style.transform = `translate3d(0,${-o * 95}vh,0) rotate(${-o * 13}deg)`;
      base.style.transform = `translate3d(0,${o * 95}vh,0) rotate(${o * 9}deg)`;
      lid.style.opacity = base.style.opacity = o >= 1 ? '0' : '1';

      const grow = seg(v, 0.03, 0.28);
      card.style.transform = `translate3d(-50%,-50%,0) rotate(${(1 - seg(v, 0.08, 0.3)) * -12}deg) scale(${0.36 + 0.64 * grow})`;
      if (floor) floor.style.opacity = String(seg(v, 0.2, 0.32));

      big.style.opacity = String(seg(v, 0.05, 0.2));
      big.style.transform = `translate3d(${(0.5 - v) * 8}vw,0,0)`;

      // The ring: cards come out stacked, spread into a circle, then scrolling turns it through every drop.
      const spread = seg(v, 0.14, 0.3);
      const theta = -seg(v, 0.32, 0.97) * (n - 1) * step;
      const R = radius * spread;
      let best = 0;
      let bestCos = -2;
      slots.forEach((slot, i) => {
        const a = i * step + theta;
        const c = Math.cos(a);
        const x = Math.sin(a) * R;
        const z = (c - 1) * R * 0.3; // shallow ring: back models stay close and big
        const y = -(1 - c) * R * 0.03;
        const k = 1.3 + 0.2 * Math.max(c, 0); // big, close models; the front one a touch bigger
        slot.style.transform = `translate3d(calc(-50% + ${x}px),${y}px,${z}px) scale(${k})`;
        // Models going round the back fade into the grey and slide back in as the ring turns. No blur.
        slot.style.opacity = String(n > 1 ? clamp((c + 0.25) / 0.45) : 1);
        slot.style.zIndex = String(Math.round((c + 1) * 100));
        if (c > bestCos) {
          bestCos = c;
          best = i;
        }
      });
      if (best !== shown) {
        shown = best;
        slots.forEach((slot, i) => slot.toggleAttribute('data-front', i === best));
        setFrontIdx(best);
      }

      const show = seg(v, 0.24, 0.32);
      info.style.opacity = String(show);
      info.style.transform = `translate3d(0,${(1 - show) * 32}px,0)`;
      info.style.visibility = show < 0.02 ? 'hidden' : 'visible';
      hint.style.opacity = String(1 - seg(v, 0.02, 0.08));

      bar.style.transform = `scaleX(${v})`;
    };

    const frame = () => {
      raf = running ? requestAnimationFrame(frame) : 0;
      const t = target();
      if (p < 0) p = t;
      p += (t - p) * 0.14;
      if (Math.abs(t - p) < 0.0004) p = t;
      if (p !== last) {
        last = p;
        paint(p);
      }
    };

    paint(target());
    const io = new IntersectionObserver(([e]) => {
      running = e.isIntersecting;
      if (running && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      window.removeEventListener('resize', measure);
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [calm, count]);

  return (
    <section
      ref={root}
      aria-labelledby={titleId}
      className={calm ? `${s.root} ${s.calm}` : s.root}
      style={calm ? undefined : { height: `${scrollScreens * 100}svh` }}
    >
      <div className={s.stage}>
        <div className={s.big} data-fd="big" aria-hidden="true">
          KOVENIK
        </div>

        <div className={s.card} data-fd="card">
          <div className={s.ring}>
            {items.map((it, i) => (
              <Link key={it.product.id} href={it.href} className={s.slot} data-fd="slot" tabIndex={-1} aria-hidden={i !== frontIdx}>
                <Face url={it.product.images[0]} alt={it.product.name} />
              </Link>
            ))}
          </div>
        </div>

        <div className={`${s.half} ${s.base}`} data-fd="base" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kovenik-wordmark-982w.webp" alt="" width={982} height={288} decoding="async" draggable={false} />
        </div>
        <div className={`${s.half} ${s.lid}`} data-fd="lid" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kovenik-wordmark-982w.webp" alt="" width={982} height={288} decoding="async" draggable={false} />
        </div>

        <div className={s.info} data-fd="info">
          <p className={s.eyebrow}>{eyebrow}</p>
          <h2 id={titleId} className={`${s.name} kv-product-name`}>
            {product.name}
          </h2>
          <p className={s.price}>
            <span>{formatINR(product.price)}</span>
            {onSale && (
              <s className={s.mrp}>
                <span className="sr-only">Was </span>
                {formatINR(product.mrp)}
              </s>
            )}
          </p>
          <Link href={href} className={`kv-btn-primary ${s.cta}`}>
            Shop now
          </Link>
        </div>

        <div className={s.hint} data-fd="hint" aria-hidden="true">
          Scroll to open
        </div>
        <div className={s.track} aria-hidden="true">
          <b data-fd="bar" />
        </div>
      </div>
    </section>
  );
}
