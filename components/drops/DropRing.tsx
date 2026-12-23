'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { cdnImage } from '@/lib/cdn-image';
import { dropImage, type Drop } from '@/lib/drops-api';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';

import s from './drop-ring.module.css';

/*
 * Members-only Featured Drops as a rotating 3D ring.
 *
 * Cards sit on a circle seen from the front with real CSS perspective: each card is placed at
 * (sin a * R, 0, (cos a - 1) * R) and keeps facing the viewer, so the front card is the largest and
 * the ones behind recede, shrink and dim. Only transform and opacity change per frame, written
 * straight to the elements (no React render per frame).
 *
 * Controls: slow auto-rotate (paused on hover, touch, keyboard focus, when off screen or the tab is
 * hidden), drag / swipe, the arrow buttons and the keyboard (Left / Right, Enter opens the front card).
 * Clicking the front card opens it; clicking a side card brings it to the front.
 * prefers-reduced-motion: no auto-rotate and moves jump instead of gliding.
 * Fewer than 4 drops: a simple centred row instead of a ring.
 */

const MIN_RING = 4;
const LIFT = 0.16; // how much higher the back of the ring sits (fraction of the radius)
const AUTO_SECONDS_PER_TURN = 48;
const RESUME_AFTER_MS = 4000;
const TAU = Math.PI * 2;

const wrap = (a: number) => {
  const r = ((a + Math.PI) % TAU + TAU) % TAU;
  return r - Math.PI;
};

type Geometry = { cardW: number; radius: number; perspective: number; spacing: number };

function geometryFor(width: number, count: number): Geometry {
  const small = width < 640;
  const cardW = small ? Math.round(Math.min(170, width * 0.42)) : width < 1024 ? 220 : 260;
  const step = TAU / count;
  // Neighbours at the front sit about one card apart; the ring never grows wider than the space.
  const wanted = (cardW * 1.02) / Math.sin(Math.min(step, Math.PI / 2));
  const room = Math.max(cardW * 0.6, (width - cardW) / 2 - (small ? 4 : 24));
  const radius = Math.max(cardW * 0.6, Math.min(wanted, room));
  return {
    cardW,
    radius,
    perspective: small ? 900 : 1600,
    spacing: Math.max(40, radius * Math.sin(Math.min(step, Math.PI / 2))),
  };
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return reduced;
}

function Price({ drop }: { drop: Drop }) {
  const price = Number(drop.price);
  const mrp = Number(drop.mrp);
  return (
    <p className={s.price}>
      <span>{formatINR(price)}</span>
      {mrp > price && <s className={s.mrp}>{formatINR(mrp)}</s>}
    </p>
  );
}

function CardMedia({ drop, width, eager }: { drop: Drop; width: number; eager?: boolean }) {
  const src = dropImage(drop);
  return (
    <div className={s.media}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cdnImage(src, width * 2)}
          alt={drop.name}
          width={width}
          height={Math.round((width * 4) / 3)}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          className={s.img}
        />
      ) : (
        <span className={s.noImage}>KOVENIK</span>
      )}
    </div>
  );
}

/* ----------------------------------------------------------- fewer than 4 */

function DropRow({ drops }: { drops: Drop[] }) {
  return (
    <ul className={s.row}>
      {drops.map((drop, i) => (
        <li key={drop.id} className={s.rowItem}>
          <Link href={`/drops/${drop.slug}`} className={s.rowLink} aria-label={`View ${drop.name}`}>
            <div className={cn(s.card, s.cardFront)}>
              <CardMedia drop={drop} width={300} eager={i === 0} />
            </div>
          </Link>
          <div className={s.caption}>
            <p className={s.dropTitle}>{drop.drop_title}</p>
            <p className={s.name}>{drop.name}</p>
            <Price drop={drop} />
            <Link href={`/drops/${drop.slug}`} className={s.view}>
              View
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

/* --------------------------------------------------------------- the ring */

function Ring({ drops }: { drops: Drop[] }) {
  const router = useRouter();
  const reduced = usePrefersReducedMotion();
  const count = drops.length;
  const step = TAU / count;

  const viewport = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const captions = useRef<(HTMLDivElement | null)[]>([]);
  const [geo, setGeo] = useState<Geometry>(() => geometryFor(1200, count));
  const [front, setFront] = useState(0);

  // Motion state lives in refs: the animation loop reads and writes it every frame.
  const angle = useRef(0);
  const target = useRef<number | null>(null);
  const pause = useRef({ hover: false, touch: false, focus: false, offscreen: true, hidden: false });
  const resumeAt = useRef(0);
  const drag = useRef<{ id: number; x: number; start: number; moved: boolean; lastX: number; lastT: number; v: number } | null>(null);
  const frontRef = useRef(0);
  const geoRef = useRef(geo);
  geoRef.current = geo;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  // Size the ring to the space it has.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setGeo(geometryFor(el.clientWidth, count));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [count]);

  const paint = useCallback(() => {
    const { radius } = geoRef.current;
    const a0 = angle.current;
    let best = 0;
    let bestCos = -2;
    for (let i = 0; i < count; i++) {
      const a = wrap(i * step - a0);
      const c = Math.cos(a);
      const f = (c + 1) / 2; // 1 at the front, 0 at the back
      const x = Math.sin(a) * radius;
      const z = (c - 1) * radius;
      // Seen slightly from above: cards further back sit higher, so the circle reads as a ring.
      const y = (c - 1) * radius * LIFT;
      const scale = 0.8 + 0.2 * f * f * f;
      const card = cards.current[i];
      if (card) {
        card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) scale(${scale.toFixed(3)})`;
        card.style.opacity = (0.28 + 0.72 * Math.pow(f, 1.6)).toFixed(3);
        card.style.setProperty('--dim', (0.55 * (1 - f)).toFixed(3));
      }
      const cap = captions.current[i];
      if (cap) cap.style.opacity = Math.max(0, Math.min(1, (f - 0.93) / 0.06)).toFixed(3);
      if (c > bestCos) {
        bestCos = c;
        best = i;
      }
    }
    if (best !== frontRef.current) {
      frontRef.current = best;
      setFront(best);
    }
  }, [count, step]);

  // The animation loop.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const speed = TAU / AUTO_SECONDS_PER_TURN;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = pause.current;
      let moved = false;
      if (target.current !== null) {
        const diff = target.current - angle.current;
        if (reducedRef.current || Math.abs(diff) < 0.0008) {
          angle.current = target.current;
          target.current = null;
        } else {
          angle.current += diff * (1 - Math.exp(-dt * 9));
        }
        moved = true;
      } else if (
        !drag.current &&
        !reducedRef.current &&
        !p.hover &&
        !p.touch &&
        !p.focus &&
        !p.offscreen &&
        !p.hidden &&
        now >= resumeAt.current
      ) {
        angle.current += speed * dt;
        moved = true;
      }
      if (moved) paint();
      raf = requestAnimationFrame(tick);
    };
    paint();
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paint]);

  useEffect(() => {
    paint();
  }, [geo, paint]);

  // Off screen or hidden tab: stop rotating (and stop spending frames on it).
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      pause.current.offscreen = !entry.isIntersecting;
    });
    io.observe(el);
    const onVis = () => (pause.current.hidden = document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const holdAuto = () => (resumeAt.current = performance.now() + RESUME_AFTER_MS);

  const go = useCallback(
    (delta: number) => {
      const base = target.current ?? Math.round(angle.current / step) * step;
      target.current = base + delta * step;
      holdAuto();
    },
    [step]
  );

  const bringToFront = (i: number) => {
    target.current = angle.current + wrap(i * step - angle.current);
    holdAuto();
  };

  const open = (i: number) => router.push(`/drops/${drops[i].slug}`);

  /* pointer: drag / swipe, plus click detection */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('a,button')) return;
    drag.current = { id: e.pointerId, x: e.clientX, start: angle.current, moved: false, lastX: e.clientX, lastT: performance.now(), v: 0 };
    target.current = null;
    if (e.pointerType !== 'mouse') pause.current.touch = true;
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      viewport.current?.setPointerCapture(e.pointerId);
    }
    if (!d.moved) return;
    const now = performance.now();
    const perPx = step / geoRef.current.spacing;
    d.v = ((e.clientX - d.lastX) * perPx) / Math.max(1, now - d.lastT);
    d.lastX = e.clientX;
    d.lastT = now;
    angle.current = d.start - dx * perPx;
    paint();
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (e.pointerType !== 'mouse') pause.current.touch = false;
    holdAuto();
    if (d.moved) {
      // A flick carries on a little, then settles on the nearest card.
      const fling = -d.v * 220;
      target.current = Math.round((angle.current + fling) / step) * step;
      return;
    }
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-index]');
    if (!el) return;
    const i = Number(el.dataset.index);
    if (i === frontRef.current) open(i);
    else bringToFront(i);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    } else if (e.key === 'Enter' && e.target === e.currentTarget) {
      e.preventDefault();
      open(frontRef.current);
    }
  };

  const cardH = Math.round((geo.cardW * 4) / 3);
  const rise = Math.round(geo.radius * 2 * LIFT);
  const current = drops[front];

  return (
    <div className={s.ringWrap}>
      <div
        ref={viewport}
        className={s.viewport}
        style={{ perspective: `${geo.perspective}px`, height: `${cardH + rise + 200}px` }}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label="Featured Drops. Use the left and right arrow keys to turn, Enter to open."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerEnter={(e) => e.pointerType === 'mouse' && (pause.current.hover = true)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && (pause.current.hover = false)}
        onFocus={() => (pause.current.focus = true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) pause.current.focus = false;
        }}
        onKeyDown={onKeyDown}
      >
        <div className={s.floor} aria-hidden="true" />
        <div className={s.stage} style={{ top: `${24 + rise}px` }}>
          {drops.map((drop, i) => {
            const isFront = i === front;
            return (
              <div
                key={drop.id}
                ref={(el) => {
                  cards.current[i] = el;
                }}
                data-index={i}
                className={cn(s.slot, isFront && s.slotFront)}
                style={{ width: `${geo.cardW}px`, marginLeft: `${-geo.cardW / 2}px` }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}: ${drop.name}`}
                aria-hidden={!isFront}
              >
                <div className={cn(s.card, isFront && s.cardFront)}>
                  <CardMedia drop={drop} width={geo.cardW} eager={i === 0} />
                  <span className={s.shade} aria-hidden="true" />
                </div>
                <div
                  ref={(el) => {
                    captions.current[i] = el;
                  }}
                  className={s.caption}
                  style={{ opacity: i === 0 ? 1 : 0 }}
                >
                  <p className={s.dropTitle}>{drop.drop_title}</p>
                  <p className={s.name}>{drop.name}</p>
                  <Price drop={drop} />
                  <Link href={`/drops/${drop.slug}`} className={s.view} tabIndex={isFront ? 0 : -1}>
                    View
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={s.controls}>
        <button type="button" className={s.arrow} onClick={() => go(-1)} aria-label="Previous drop">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className={s.counter} aria-live="polite">
          <span className="sr-only">Showing </span>
          {String(front + 1).padStart(2, '0')} <span aria-hidden="true">/</span>
          <span className="sr-only">of</span> {String(count).padStart(2, '0')}
          <span className="sr-only">: {current?.name}</span>
        </p>
        <button type="button" className={s.arrow} onClick={() => go(1)} aria-label="Next drop">
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- public */

export function DropRing({ drops }: { drops: Drop[] }) {
  const ordered = useMemo(() => drops, [drops]);
  if (ordered.length === 0) return null;
  return ordered.length < MIN_RING ? <DropRow drops={ordered} /> : <Ring drops={ordered} />;
}

export function DropRingSkeleton() {
  return (
    <div className={s.skeleton} role="status" aria-label="Loading Featured Drops">
      {[0, 1, 2].map((i) => (
        <span key={i} className={cn(s.skelCard, i === 1 && s.skelFront)} />
      ))}
    </div>
  );
}

export function DropEmpty() {
  return (
    <div className={s.empty}>
      <p className={s.emptyTitle}>No drops live right now</p>
      <p className={s.emptyBody}>New members-only pieces land here first. Check back soon.</p>
      <Link href="/shop" className={s.emptyLink}>
        Shop the collection
      </Link>
    </div>
  );
}
