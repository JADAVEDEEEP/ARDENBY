/**
 * The one KOVENIK logo: the supplied artwork (/kovenik-wordmark.png, 1200x352, transparent).
 * Used as-is: only the height is set, width stays auto, so it is never stretched, cropped or filtered.
 * Every place that shows the logo (header, mobile menu, footer, login, admin, 404) renders this.
 * The PNG has transparent padding around the letters, so the visible lettering is roughly 70% of `height`.
 */
const HEIGHTS = { sm: 44, md: 56, lg: 72 } as const;

/** [width, height] of the WebP copies in /public. */
const WEBP = [[164, 48], [245, 72], [327, 96], [491, 144], [655, 192], [982, 288]] as const;

export function KovenikWordmark({
  size = 'md',
  height,
  className,
}: {
  size?: keyof typeof HEIGHTS;
  /** Overrides `size` with an exact pixel height (must stay at or below 800). */
  height?: number;
  className?: string;
}) {
  const h = Math.min(height ?? HEIGHTS[size], 800);
  const w = Math.round((h * 1200) / 352);
  // Pre-scaled WebP copies (Lanczos, 5-36 KB instead of the 99 KB master PNG); the browser picks the one that
  // matches this height on the screen's pixel density, so the artwork stays crisp on normal and retina screens.
  return (
    // Plain <img> on purpose: next/image would re-encode and resize the artwork.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={h * 2 <= 288 ? `/kovenik-wordmark-${WEBP.find(([, wh]) => wh >= h * 2)![0]}w.webp` : '/kovenik-wordmark.png'}
      srcSet={h <= 288 ? WEBP.map(([ww]) => `/kovenik-wordmark-${ww}w.webp ${ww}w`).join(', ') + ', /kovenik-wordmark.png 1200w' : undefined}
      sizes={`${w}px`}
      alt="KOVENIK"
      width={w}
      height={h}
      style={{ height: h, width: 'auto', maxWidth: 'none' }}
      className={className ? `block ${className}` : 'block'}
      draggable={false}
    />
  );
}
