'use client';

import Link from 'next/link';
import { gsap } from 'gsap';
import { useEffect, useId, useRef, useState } from 'react';

import { useProductMemberPrice } from '@/components/membership/member-price-tag';
import { cdnImage } from '@/lib/cdn-image';
import { discountPercent, formatINR } from '@/lib/format';
import type { SpotlightItem } from './SpotlightStage';

import s from './shop-the-look.module.css';

/**
 * Shop the Look (homepage): a pinned screen where every live drop stands on an elliptical 3D ring.
 * Scrolling in opens a shutter, then each further stretch of scroll turns the ring to the next model.
 * Only transform and opacity animate. Reduced motion: no pin, no shutter; tapping a side model brings it to the front.
 */

const SHUTTER_SVH = 40; // scroll spent opening the shutter
const PER_MODEL_SVH = 55; // scroll spent per model change

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Phones: each model holds the centre for a while, then the change happens in the middle of its scroll stretch. */
const dwell = (pos: number) => {
  const i = Math.floor(pos);
  const t = clamp((pos - i - 0.25) / 0.5);
  return i + t * t * (3 - 2 * t);
};
const wrap = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;

export default function ShopTheLook({ items, eyebrow }: { items: SpotlightItem[]; eyebrow: string }) {
  const n = items.length;
  const titleId = useId();
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const orbit = useRef<SVGSVGElement>(null);
  const slots = useRef<(HTMLAnchorElement | null)[]>([]);
  const info = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const posRef = useRef(0);
  const goRef = useRef<(i: number) => void>(() => {});
  const [active, setActive] = useState(0);
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    setCalm(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  const scrollSvh = SHUTTER_SVH + Math.max(0, n - 1) * PER_MODEL_SVH;

  useEffect(() => {
    const el = root.current;
    const v = view.current;
    if (!el || !v || !n) return;
    let rx = 260; // ring half-width
    let ry = 40; // ring half-depth, as seen on the floor
    let shown = -1;
    let phone = false; // below 640px: one big model with a neighbour on each side, instead of the full ring
    let w = 0;
    const step = (Math.PI * 2) / Math.max(n, 1);

    const layout = (pos: number) => {
      posRef.current = pos;
      slots.current.forEach((slot, i) => {
        if (!slot) return;
        if (phone) {
          const d = n > 1 ? wrap(i - pos, n) : 0;
          const far = Math.abs(d);
          const side = Math.min(far, 1);
          const x = Math.sign(d) * (side * 0.37 + Math.max(0, far - 1) * 0.2) * w;
          slot.style.transform = `translate3d(calc(-50% + ${x}px),${-side * ry}px,0) scale(${1 - side * 0.3})`;
          slot.style.opacity = String(far <= 1 ? 1 - side * 0.5 : clamp(1.6 - far) * (0.5 / 0.6));
          slot.style.zIndex = String(Math.round(200 - Math.min(far, 4) * 40));
          return;
        }
        const a = (n > 1 ? wrap(i - pos, n) : 0) * step;
        const c = Math.cos(a); // 1 = front, -1 = back
        const near = (c + 1) / 2;
        const scale = 0.4 + 0.6 * near * near * near;
        // Feet stay on the orbit line: the further back, the higher on screen.
        slot.style.transform = `translate3d(calc(-50% + ${Math.sin(a) * rx}px),${(c - 1) * ry}px,0) scale(${scale})`;
        // Models going round the back fade out and come back in on the other side.
        slot.style.opacity = String(clamp((c + 0.25) / 0.45));
        slot.style.zIndex = String(Math.round(near * 200));
      });
      const a = ((Math.round(pos) % n) + n) % n;
      if (a !== shown) {
        shown = a;
        setActive(a);
      }
    };

    const measure = () => {
      w = v.offsetWidth;
      phone = w < 640;
      const h = v.offsetHeight;
      rx = Math.min(w * (w < 640 ? 0.38 : 0.41), h * 0.95);
      ry = Math.min(rx * 0.17, h * 0.09);
      if (orbit.current) {
        orbit.current.style.width = `${rx * 2}px`;
        orbit.current.style.height = `${ry * 2}px`;
      }
      layout(posRef.current);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    measure();

    if (calm) {
      // No pin: a tap on a side model brings it to the centre at once.
      goRef.current = (i) => layout(Math.round(posRef.current) + Math.round(wrap(i - posRef.current, n)));
      return () => ro.disconnect();
    }

    const shutterEnd = SHUTTER_SVH / scrollSvh;
    const progress = () => {
      const r = el.getBoundingClientRect();
      const range = el.offsetHeight - window.innerHeight;
      return range > 0 ? clamp(-r.top / range) : 0;
    };
    const paint = (p: number) => {
      const o = clamp(p / shutterEnd);
      const e = 1 - Math.pow(1 - o, 3);
      if (top.current) top.current.style.transform = `translate3d(0,${-e * 101}%,0)`;
      if (bottom.current) bottom.current.style.transform = `translate3d(0,${e * 101}%,0)`;
      const pos = n > 1 ? clamp((p - shutterEnd) / (1 - shutterEnd)) * (n - 1) : 0;
      layout(phone ? dwell(pos) : pos);
      if (bar.current) bar.current.style.transform = `scaleX(${(posRef.current + 1) / n})`;
    };

    // A side model tapped: scroll the page to where that model is at the centre.
    goRef.current = (i) => {
      const range = el.offsetHeight - window.innerHeight;
      const target = Math.round(posRef.current) + Math.round(wrap(i - posRef.current, n));
      const idx = Math.max(0, Math.min(n - 1, target));
      const p = shutterEnd + (n > 1 ? idx / (n - 1) : 0) * (1 - shutterEnd);
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top + p * range, behavior: 'smooth' });
    };

    let p = -1;
    let running = false;
    const tick = () => {
      const t = progress();
      if (p < 0) p = t;
      p += (t - p) * 0.14;
      if (Math.abs(t - p) < 0.0004) p = t;
      paint(p);
    };
    const io = new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !running) {
        running = true;
        gsap.ticker.add(tick);
      } else if (!en.isIntersecting && running) {
        running = false;
        gsap.ticker.remove(tick);
      }
    });
    io.observe(el);
    paint(progress());

    return () => {
      ro.disconnect();
      io.disconnect();
      gsap.ticker.remove(tick);
    };
  }, [n, calm, scrollSvh]);

  // Product details slide in each time a new model reaches the centre.
  useEffect(() => {
    if (!info.current || calm) return;
    const t = gsap.fromTo(info.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
    return () => {
      t.kill();
    };
  }, [active, calm]);

  const it = items[active] ?? items[0];
  const price = Number(it?.product.price ?? 0);
  // Drops get the member discount too: the pill shows the member price, the actual price sits beside it struck through.
  const memberInfo = useProductMemberPrice(it?.product.id ?? '', price);
  if (!n || !it) return null;
  const shown = memberInfo ? Math.round(memberInfo.memberPrice) : price;
  const mrp = Number(it.product.mrp);
  const was = memberInfo ? price : mrp > price ? mrp : 0;
  const off = was > shown ? discountPercent(was, shown) : 0;

  return (
    <section
      ref={root}
      className={calm ? `${s.root} ${s.calm}` : s.root}
      style={calm ? undefined : { height: `calc(100svh + ${scrollSvh}svh)` }}
      aria-labelledby={titleId}
      aria-roledescription="carousel"
    >
      <div className={s.stage}>
        <header className={s.head}>
          <p className={s.eyebrow}>{eyebrow}</p>
          <h2 id={titleId} className={s.title}>
            Shop the Look
          </h2>
          {/* Phones: the counter sits in the title row (the one in the details is hidden there). */}
          <p className={s.headCount} aria-hidden="true">
            {String(active + 1).padStart(2, '0')} <span>/ {String(n).padStart(2, '0')}</span>
          </p>
        </header>

        <div ref={view} className={s.view}>
          {/* SVG, because the site squares every CSS border-radius. */}
          <svg ref={orbit} className={s.orbit} aria-hidden="true">
            <ellipse cx="50%" cy="50%" rx="50%" ry="50%" />
          </svg>
          {items.map((m, i) => (
            <Link
              key={m.product.id}
              ref={(el) => {
                slots.current[i] = el;
              }}
              href={m.href}
              className={s.slot}
              data-active={i === active ? '' : undefined}
              tabIndex={-1}
              aria-hidden={i !== active}
              draggable={false}
              onClick={(e) => {
                // A side model comes to the centre first; the centre model opens its product.
                if (i !== active) {
                  e.preventDefault();
                  goRef.current(i);
                }
              }}
            >
              {/* Plain img: the CDN URL already asks for the right size and format. Sync decoding: async left a side model blank until the next scroll. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cdnImage(m.product.images[0], 900)}
                srcSet={`${cdnImage(m.product.images[0], 600)} 600w, ${cdnImage(m.product.images[0], 900)} 900w, ${cdnImage(m.product.images[0], 1200)} 1200w`}
                sizes="(min-width: 768px) 520px, 70vw"
                alt={m.product.name}
                width={900}
                height={1200}
                decoding="sync"
                draggable={false}
              />
            </Link>
          ))}
        </div>

        {!calm && (
          <div className={s.bar} aria-hidden="true">
            <b ref={bar} />
          </div>
        )}

        <div ref={info} className={s.info} aria-live="polite">
          <p className={s.count}>
            {String(active + 1).padStart(2, '0')} <span>/ {String(n).padStart(2, '0')}</span>
          </p>
          <Link href={it.href} className={s.name}>
            {it.product.name}
          </Link>
          <div className={s.price}>
            <span className={s.memberPill}>
              {memberInfo && 'Member Price '}
              <strong>{formatINR(shown)}</strong>
            </span>
            {off > 0 && (
              <>
                <s className={s.mrp}>{formatINR(was)}</s>
                <span className={s.off}>{off}% off</span>
              </>
            )}
          </div>
          <div className={s.actions}>
            <Link href={it.href} className={`kv-btn-primary ${s.cta}`}>
              Shop now
            </Link>
            <Link href={it.href} className={s.details}>
              View details
            </Link>
          </div>
        </div>

        {!calm && (
          <>
            <div ref={top} className={`${s.shutter} ${s.shutterTop}`} aria-hidden="true">
              <span className={s.shutterWord}>Shop the</span>
            </div>
            <div ref={bottom} className={`${s.shutter} ${s.shutterBottom}`} aria-hidden="true">
              <span className={s.shutterWord}>Look</span>
              <span className={s.shutterHint}>Scroll to open</span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
