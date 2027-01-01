'use client';

import Link from 'next/link';
import { gsap } from 'gsap';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { useProductMemberPrice } from '@/components/membership/member-price-tag';
import { cdnImage } from '@/lib/cdn-image';
import { formatINR } from '@/lib/format';
import FalconShutter from './FalconShutter';
import LookPanel, { type LookItem } from './LookPanel';

import s from './shop-the-look.module.css';

/**
 * Featured Drop (homepage): behind the falcon shutter, every live drop stands on an endless 3D ring.
 * Drag, swipe sideways or use the arrow keys to turn it; it glides on and stops with a model in the centre.
 * Choosing a model clears the room, moves that model left and opens its details. Closing brings the ring back.
 * Only transform and opacity animate. Reduced motion: no shutter, and every move is instant.
 */

const PERSPECTIVE = 1600;
const STEP = Math.PI / 6; // angle between two models
const SIZES = [1, 0.8, 0.65, 0.54, 0.5]; // size on screen: centre, next, outer, then fading out at the back

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const wrap = (d: number, n: number) => ((((d + n / 2) % n) + n) % n) - n / 2;
const sizeAt = (far: number) => {
  const i = Math.min(Math.floor(far), SIZES.length - 2);
  return SIZES[i] + (SIZES[i + 1] - SIZES[i]) * Math.min(far - i, 1);
};

export default function ShopTheLook({ items, eyebrow }: { items: LookItem[]; eyebrow: string }) {
  const n = items.length;
  const titleId = useId();
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLAnchorElement | null)[]>([]);
  // pos: which model is in the centre (endless, so it can be any number). open: 0 = ring, 1 = one model chosen.
  const st = useRef({ pos: 0, open: 0, chosen: -1, w: 0, h: 0, rx: 300, cover: 0, phone: false });
  const moved = useRef(false); // the last press was a drag, not a click
  const [active, setActive] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [calm, setCalm] = useState(false);
  const [shutter, setShutter] = useState<'closed' | 'opening' | 'gone'>('closed');

  const layout = useCallback(() => {
    const { pos, open, chosen: pick, w, h, rx, cover, phone } = st.current;
    const edge = Math.min(3.5, n / 2);
    slots.current.forEach((slot, i) => {
      if (!slot) return;
      const d = n > 1 ? wrap(i - pos, n) : 0;
      const far = Math.abs(d);
      const a = clamp(d * STEP, -Math.PI / 2, Math.PI / 2);
      const z = -(1 - Math.cos(a)) * rx * 0.9;
      const f = PERSPECTIVE / (PERSPECTIVE - z); // how much the perspective itself shrinks it
      let x = (Math.sin(a) * rx) / f;
      let y = 0;
      let size = sizeAt(far) / f;
      let alpha = n > 1 ? clamp((edge - far) / 0.6) : 1;
      if (pick >= 0) {
        if (i === pick) {
          if (phone) {
            y = -cover * open;
            size *= 1 - open * (1 - clamp((h - cover) / h, 0.3, 1));
          } else {
            x -= w * 0.17 * open;
          }
        } else {
          alpha *= 1 - open;
        }
      }
      slot.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px),${y.toFixed(1)}px,${z.toFixed(1)}px) scale(${size.toFixed(4)})`;
      slot.style.opacity = alpha.toFixed(3);
      slot.style.visibility = alpha < 0.01 ? 'hidden' : 'visible';
      slot.style.zIndex = String(i === pick ? 120 : Math.round(100 - far * 10));
    });
    if (caption.current) caption.current.style.opacity = String(1 - open);
    setActive(((Math.round(pos) % n) + n) % n);
  }, [n]);

  const turnTo = useCallback(
    (pos: number, duration: number, ease = 'power3.out') => {
      gsap.killTweensOf(st.current, 'pos');
      gsap.to(st.current, { pos, duration: calm ? 0 : duration, ease, onUpdate: layout, onComplete: layout });
    },
    [calm, layout],
  );

  const choose = useCallback(
    (i: number) => {
      const c = st.current;
      c.chosen = i;
      setChosen(i);
      root.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); // the details need the whole room in view
      turnTo(Math.round(c.pos + wrap(i - c.pos, n)), 0.6, 'power2.inOut');
    },
    [n, turnTo, calm],
  );
  const close = useCallback(() => {
    setChosen(null);
    view.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    setCalm(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  // Sizes.
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const measure = () => {
      const c = st.current;
      c.w = v.offsetWidth;
      c.h = v.offsetHeight;
      c.phone = window.innerWidth < 768;
      c.rx = Math.max(c.h * 0.58, Math.min(c.w * 0.43, c.h * 1.05));
      // Phones: how much of the ring the bottom sheet hides.
      const p = panel.current;
      const stage = v.parentElement;
      c.cover = p && stage ? Math.max(0, p.offsetHeight - (stage.clientHeight - v.offsetTop - c.h)) : 0;
      layout();
    };
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    if (panel.current) ro.observe(panel.current);
    measure();
    return () => ro.disconnect();
  }, [layout, calm]);

  // Open and close the chosen model.
  useEffect(() => {
    const c = st.current;
    const open = chosen !== null;
    if (!open && c.chosen < 0) return;
    const t = gsap.to(c, {
      open: open ? 1 : 0,
      duration: calm ? 0 : 0.6,
      ease: 'power3.inOut',
      onUpdate: layout,
      onComplete: () => {
        if (!open) c.chosen = -1;
        layout();
      },
    });
    if (open) panel.current?.querySelector<HTMLElement>('[data-close]')?.focus({ preventScroll: true });
    return () => {
      t.kill();
    };
  }, [chosen, calm, layout]);

  useEffect(() => {
    if (chosen === null) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chosen, close]);

  // Scrolling into the section opens the shutter, the same as a tap on it.
  useEffect(() => {
    const el = root.current;
    if (!el || calm || shutter !== 'closed') return;
    const check = () => {
      const r = el.getBoundingClientRect();
      // Most of the room is on screen.
      if (r.top < window.innerHeight * 0.35 && r.bottom > window.innerHeight * 0.5) setShutter('opening');
    };
    window.addEventListener('scroll', check, { passive: true });
    check();
    return () => window.removeEventListener('scroll', check);
  }, [calm, shutter]);

  // Drag, swipe and sideways trackpad scrolling.
  useEffect(() => {
    const v = view.current;
    if (!v || n < 2) return;
    const c = st.current;
    const perModel = () => c.rx * 0.5; // pixels of drag per model
    let id = -1;
    let startX = 0;
    let lastX = 0;
    let lastT = 0;
    let speed = 0; // px per ms
    let wheelEnd = 0;

    /** Glides on from the current speed, then stops with a model exactly in the centre. */
    const settle = (v0: number) => {
      const target = Math.round(c.pos - (v0 * 320) / perModel());
      turnTo(target, clamp(0.45 + Math.abs(target - c.pos) * 0.22, 0.45, 1.5));
    };
    const down = (e: PointerEvent) => {
      moved.current = false;
      if (c.chosen >= 0 || (e.pointerType === 'mouse' && e.button !== 0)) return;
      id = e.pointerId;
      startX = lastX = e.clientX;
      lastT = e.timeStamp;
      speed = 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      if (!moved.current) {
        if (Math.abs(e.clientX - startX) < 6) return;
        moved.current = true;
        lastX = e.clientX;
        gsap.killTweensOf(c, 'pos');
        v.setPointerCapture(id);
        v.dataset.drag = '';
      }
      const dx = e.clientX - lastX;
      const dt = Math.max(1, e.timeStamp - lastT);
      speed = speed * 0.6 + (dx / dt) * 0.4;
      lastX = e.clientX;
      lastT = e.timeStamp;
      c.pos -= dx / perModel();
      layout();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      delete v.dataset.drag;
      if (moved.current) settle(e.timeStamp - lastT > 80 ? 0 : speed);
    };
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // up and down still scrolls the page
      e.preventDefault();
      if (c.chosen >= 0) return;
      gsap.killTweensOf(c, 'pos');
      c.pos += e.deltaX / perModel() / 1.5;
      layout();
      window.clearTimeout(wheelEnd);
      wheelEnd = window.setTimeout(() => settle(0), 120);
    };
    v.addEventListener('pointerdown', down);
    v.addEventListener('pointermove', move);
    v.addEventListener('pointerup', up);
    v.addEventListener('pointercancel', up);
    v.addEventListener('wheel', wheel, { passive: false });
    return () => {
      window.clearTimeout(wheelEnd);
      v.removeEventListener('pointerdown', down);
      v.removeEventListener('pointermove', move);
      v.removeEventListener('pointerup', up);
      v.removeEventListener('pointercancel', up);
      v.removeEventListener('wheel', wheel);
    };
  }, [n, layout, turnTo]);

  useEffect(() => {
    const c = st.current;
    return () => gsap.killTweensOf(c);
  }, []);

  // The panel keeps its last product while it slides away.
  const lastChosen = useRef(0);
  if (chosen !== null) lastChosen.current = chosen;
  const it = items[active] ?? items[0];
  const price = Number(it?.product.price ?? 0);
  const member = useProductMemberPrice(it?.product.id ?? '', price);
  if (!n || !it) return null;
  const covered = !calm && shutter !== 'gone';

  return (
    <section
      ref={root}
      className={s.root}
      aria-labelledby={titleId}
    >
      <div className={s.stage} data-chosen={chosen !== null ? '' : undefined}>
        <header className={`${s.head} kv-na-head`}>
          <h2 id={titleId} className="kv-section-title text-kv-ink">
            {eyebrow}
          </h2>
          <p className={s.count} aria-hidden="true">
            {active + 1} / {n}
          </p>
        </header>

        <div
          ref={view}
          className={s.view}
          role="group"
          aria-roledescription="carousel"
          aria-label="Looks. Use the left and right arrow keys to turn, Enter to open."
          tabIndex={covered ? -1 : 0}
          onKeyDown={(e) => {
            if (chosen !== null) return;
            const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (dir) {
              e.preventDefault();
              turnTo(Math.round(st.current.pos) + dir, 0.5);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              choose(active);
            }
          }}
          onClick={(e) => {
            if (chosen !== null && e.target === e.currentTarget) close();
          }}
        >
          {items.map((m, i) => (
            <Link
              key={m.product.id}
              ref={(el) => {
                slots.current[i] = el;
              }}
              href={m.href}
              className={s.slot}
              tabIndex={-1}
              aria-hidden={i !== active}
              draggable={false}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return; // open the product page in a new tab
                e.preventDefault();
                if (moved.current) moved.current = false;
                else if (chosen === null) choose(i);
              }}
            >
              {/* Plain img: the CDN URL already asks for the right size and format. Sync decoding: async left a side model blank until the next move. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cdnImage(m.product.images[0], 900)}
                srcSet={`${cdnImage(m.product.images[0], 600)} 600w, ${cdnImage(m.product.images[0], 900)} 900w, ${cdnImage(m.product.images[0], 1200)} 1200w`}
                sizes="(min-width: 768px) 520px, 70vw"
                alt={m.product.name}
                width={900}
                height={1350}
                decoding="sync"
                draggable={false}
              />
            </Link>
          ))}
        </div>

        <div ref={caption} className={s.caption} aria-live="polite">
          <p className={s.name}>{it.product.name}</p>
          <p className={s.sub}>{formatINR(member ? Math.round(member.memberPrice) : price)}</p>
        </div>

        <LookPanel ref={panel} item={items[chosen ?? lastChosen.current] ?? it} open={chosen !== null} onClose={close} />

        {covered && (
          <FalconShutter
            open={shutter === 'opening'}
            onOpen={() => setShutter((v) => (v === 'closed' ? 'opening' : v))}
            onLift={() => {
              // The ring turns into place as the shutter goes up.
              st.current.pos = -1.5;
              layout();
              turnTo(0, 1.1);
            }}
            onDone={() => setShutter('gone')}
          />
        )}
      </div>
    </section>
  );
}
