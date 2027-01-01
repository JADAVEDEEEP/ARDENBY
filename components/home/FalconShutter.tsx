'use client';

import { gsap } from 'gsap';
import { useEffect, useRef } from 'react';

import { SIDE_BODY, SIDE_FAR_WING, SIDE_WING, TOP_BODY, TOP_WING, type Part } from './falcon-art';
import s from './shop-the-look.module.css';

/**
 * The closed Featured Drop shutter. When `open` turns true a falcon flies in from the left, spreads its wings over
 * the heading, becomes a silhouette cut into the letters, then flies up as the whole shutter lifts (2 seconds).
 * The falcon has the shutter's own black, so without its white outline it reads as negative space.
 */
function Shape({ part }: { part: Part }) {
  return (
    <>
      <path d={part.shape} className={s.birdShape} />
      <path d={part.lines} className={s.birdLines} />
    </>
  );
}

export default function FalconShutter({
  open,
  onOpen,
  onLift,
  onDone,
}: {
  open: boolean;
  onOpen: () => void;
  /** The shutter starts to lift. */
  onLift: () => void;
  onDone: () => void;
}) {
  const root = useRef<HTMLButtonElement>(null);
  const calls = useRef({ onLift, onDone });
  calls.current = { onLift, onDone };

  useEffect(() => {
    const el = root.current;
    if (!open || !el) return;
    const ctx = gsap.context((self) => {
      const q = self.selector!;
      const svg = q('[data-bird]')[0] as SVGSVGElement;
      const word = q('[data-word]')[0] as HTMLElement;
      const W = el.offsetWidth;
      const H = el.offsetHeight;
      const unit = svg.getBoundingClientRect().width / 800; // screen px per drawing unit
      // The spread falcon (about 340 units tall) ends a little taller than the capitals.
      const small = (parseFloat(getComputedStyle(word).fontSize) * 0.95) / (340 * unit);
      const ink = q('[data-top] path');
      const find = (name: string) => q(`[data-${name}]`) as SVGGElement[];
      const [side, top, near, far, wings] = ['side', 'top', 'wing', 'far', 'spread'].map(find);

      // One plain object drives the bird. Written as SVG attributes, so every part turns around its own joint.
      const b = { flap: 1, turn: 0, side: 1, bank: 45, size: 0.85, top: 0, spread: 0.3, drop: 0 };
      const draw = () => {
        side[0].setAttribute('transform', `rotate(${b.turn}) scale(${1 + b.turn / 260})`);
        side[0].setAttribute('opacity', String(b.side));
        near[0].setAttribute('transform', `translate(0 -30) scale(1 ${b.flap}) translate(0 30)`);
        far[0].setAttribute('transform', `scale(1 ${b.flap * 0.9})`);
        top[0].setAttribute('transform', `translate(0 ${b.drop}) rotate(${b.bank}) scale(${b.size})`);
        top[0].setAttribute('opacity', String(b.top));
        wings.forEach((w) => w.setAttribute('transform', `scale(${b.spread} 1)`));
      };
      draw();

      gsap
        .timeline({ onUpdate: draw, onComplete: () => calls.current.onDone() })
        .to('[data-hint]', { opacity: 0, duration: 0.2 }, 0)
        // In from the left on beating wings.
        .fromTo(svg, { x: -(W / 2 + 420 * unit), y: H * 0.1 }, { x: 0, y: 0, duration: 0.85, ease: 'power1.out' }, 0)
        .to(b, { flap: -0.7, duration: 0.17, ease: 'sine.inOut', repeat: 4, yoyo: true }, 0)
        // Banks upward and opens its wings evenly.
        .to(b, { turn: -65, side: 0, duration: 0.14, ease: 'power1.in' }, 0.76)
        .to(b, { bank: 0, size: 1, duration: 0.24, ease: 'power2.out' }, 0.82)
        .to(b, { top: 1, duration: 0.1, ease: 'none' }, 0.82)
        .to(b, { spread: 1, duration: 0.3, ease: 'power2.out' }, 0.8)
        // Loses its detail and settles into the heading as a cut-out.
        // The drop puts its head and wings inside the height of the capitals.
        .to(b, { size: small, drop: 70 * small, duration: 0.24, ease: 'power2.inOut' }, 1.1)
        .to(ink, { strokeOpacity: 0, duration: 0.2, ease: 'none' }, 1.1)
        // Takes off, and the shutter goes up with it.
        .to(ink, { strokeOpacity: 1, duration: 0.12, ease: 'none' }, 1.44)
        .to(b, { spread: 0.7, duration: 0.14, ease: 'sine.inOut', repeat: 3, yoyo: true }, 1.44)
        .to(svg, { y: -H * 0.8, duration: 0.56, ease: 'power2.in' }, 1.42)
        // A microtask, so the ring's own tween does not belong to (and end with) this animation.
        .call(() => queueMicrotask(() => calls.current.onLift()), undefined, 1.42)
        .to(el, { yPercent: -101, duration: 0.56, ease: 'power2.inOut' }, 1.44);
    }, el);
    return () => ctx.revert();
  }, [open]);

  return (
    <button ref={root} type="button" className={s.shutter} onClick={onOpen} aria-label="Open Featured Drop">
      <span data-word="" className={s.shutterWord}>
        <span>Featured</span> <span>Drop</span>
      </span>
      <span data-hint="" className={s.shutterHint}>
        Scroll or tap to open
      </span>
      <svg data-bird="" className={s.bird} viewBox="-400 -400 800 800" aria-hidden="true">
        <g data-side="" opacity="0">
          <g transform="translate(20 -30)">
            <g data-far="">
              <Shape part={SIDE_FAR_WING} />
            </g>
          </g>
          <Shape part={SIDE_BODY} />
          <g data-wing="">
            <Shape part={SIDE_WING} />
          </g>
        </g>
        <g data-top="" opacity="0">
          {[1, -1].map((side) => (
            <g key={side} transform={`scale(${side} 1)`}>
              <g data-spread="">
                <Shape part={TOP_WING} />
              </g>
            </g>
          ))}
          <Shape part={TOP_BODY} />
        </g>
      </svg>
    </button>
  );
}
