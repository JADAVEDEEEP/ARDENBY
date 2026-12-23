'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Crown, Loader2, ShoppingBag } from 'lucide-react';

import NotFound from '@/app/not-found';
import { ProductGallery } from '@/app/product/[slug]/product-gallery';
import { fetchDrop, isNoAccess, type Drop } from '@/lib/drops-api';
import { formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCartStore } from '@/store/cart-store';

/**
 * /drops/[slug]: a members-only Featured Drop. Loaded in the browser with the member's own session
 * (the normal product page is fetched on the server without it). The API answers 404 to guests,
 * non-members, expired members and for drops that are not live, so all of them see "not found".
 * The bag and checkout re-check membership on the server as well.
 */

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];
const rank = (size: string) => {
  const i = SIZE_ORDER.indexOf(size.trim().toUpperCase());
  return i === -1 ? SIZE_ORDER.length : i;
};

type State = { status: 'loading' } | { status: 'ready'; drop: Drop } | { status: 'no-access' } | { status: 'error'; message: string };

export default function DropProductPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || '');
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [size, setSize] = useState<string | null>(null);
  const [needSize, setNeedSize] = useState(false);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const addItem = useCartStore((s) => s.addItem);

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    fetchDrop(slug)
      .then((drop) => alive && setState({ status: 'ready', drop }))
      .catch((error) => {
        if (!alive) return;
        if (isNoAccess(error)) setState({ status: 'no-access' });
        else setState({ status: 'error', message: error instanceof Error ? error.message : 'Could not load this drop.' });
      });
    return () => {
      alive = false;
    };
  }, [slug, attempt]);

  const drop = state.status === 'ready' ? state.drop : null;
  const images = useMemo(() => (drop ? drop.images.map((i) => i.image_url) : []), [drop]);
  const variants = useMemo(
    () => (drop ? [...drop.variants].sort((a, b) => rank(a.size) - rank(b.size)) : []),
    [drop]
  );

  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setLightbox(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  if (state.status === 'no-access') return <NotFound />;

  if (state.status === 'loading') {
    return (
      <main className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading">
        <Loader2 className="h-6 w-6 animate-spin text-[#5C5A55] motion-reduce:animate-none" aria-hidden="true" />
      </main>
    );
  }

  if (state.status === 'error' || !drop) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <p className="text-[15px] text-[#0F0F10]">{state.status === 'error' ? state.message : 'Could not load this drop.'}</p>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="mt-4 inline-flex min-h-[44px] items-center rounded bg-[#0F0F10] px-6 text-[12px] font-bold uppercase tracking-[0.16em] text-white"
        >
          Try again
        </button>
      </main>
    );
  }

  const price = Number(drop.price);
  const mrp = Number(drop.mrp);
  const chosen = variants.find((v) => v.size === size) || null;
  const totalStock = variants.reduce((t, v) => t + Math.max(0, Number(v.inventory) || 0), 0);

  const addToBag = async () => {
    if (!chosen) {
      setNeedSize(true);
      return;
    }
    setBusy(true);
    setAdded(false);
    try {
      const ok = await addItem(
        {
          productId: drop.id,
          variantId: chosen.id,
          slug: drop.slug,
          name: drop.name,
          image: images[0] ?? '',
          size: chosen.size,
          color: chosen.color,
          price,
          mrp,
        } as unknown as Parameters<typeof addItem>[0],
        1
      );
      if (ok) setAdded(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="bg-white pb-16">
      <div className="mx-auto max-w-[var(--ds-max)] px-[var(--ds-gutter)] pt-6">
        <Link
          href="/drops"
          className="inline-flex min-h-[44px] items-center gap-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#0F0F10] hover:text-ds-signal"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> All drops
        </Link>

        <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-12">
          <div>
            {images.length ? (
              <ProductGallery images={images} name={drop.name} labels={['Members only']} onOpenFullscreen={(i) => setLightbox(i)} />
            ) : (
              <div className="flex aspect-[4/5] items-center justify-center bg-[#E2DFD8] text-[#5C5A55]">No image</div>
            )}
          </div>

          <div className="lg:sticky lg:top-[calc(var(--header-h,96px)+24px)] lg:self-start">
            <p className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0F0F10] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-white">
              <Crown className="h-3.5 w-3.5" aria-hidden="true" /> {drop.drop_title}
            </p>
            <h1 className="kv-section-title mt-3 !text-[clamp(2rem,1.4rem+2.4vw,3.25rem)]">{drop.name}</h1>
            <p className="mt-3 flex items-baseline gap-3 tabular-nums">
              <span className="text-[24px] font-bold text-[#0F0F10]">{formatINR(price)}</span>
              {mrp > price && <s className="text-[16px] text-[#5C5A55]">{formatINR(mrp)}</s>}
            </p>
            <p className="mt-1 text-[13px] text-[#5C5A55]">Inclusive of all taxes. Free shipping for members.</p>

            <fieldset className="mt-6">
              <legend className={cn('text-[13px] font-bold uppercase tracking-[0.14em]', needSize && !chosen ? 'text-ds-signal' : 'text-[#0F0F10]')}>
                {needSize && !chosen ? 'Please choose a size' : 'Size'}
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {variants.map((v) => {
                  const out = Number(v.inventory) <= 0;
                  const on = size === v.size;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={out}
                      aria-pressed={on}
                      onClick={() => {
                        setSize(v.size);
                        setNeedSize(false);
                        setAdded(false);
                      }}
                      className={cn(
                        'min-h-[48px] min-w-[56px] rounded-[2px] border px-4 text-[15px] font-semibold transition-colors',
                        on ? 'border-[#0F0F10] bg-[#0F0F10] text-white' : 'border-[#D7D4CC] bg-white text-[#0F0F10] hover:border-[#0F0F10]',
                        out && 'cursor-not-allowed border-dashed text-[#A9A6A0] line-through hover:border-[#D7D4CC]'
                      )}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>
              {chosen && Number(chosen.inventory) > 0 && Number(chosen.inventory) <= 5 && (
                <p className="mt-2 text-[13px] font-semibold text-ds-signal">Only {Number(chosen.inventory)} left in {chosen.size}</p>
              )}
            </fieldset>

            <button
              type="button"
              onClick={addToBag}
              disabled={busy || totalStock === 0}
              className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[2px] bg-[#0F0F10] px-6 text-[14px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-ds-signal disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ShoppingBag className="h-5 w-5" aria-hidden="true" />}
              {totalStock === 0 ? 'Sold out' : 'Add to bag'}
            </button>
            <p aria-live="polite" className="mt-3 min-h-[20px] text-[14px] text-[#1F7A4D]">
              {added && (
                <>
                  Added to your bag.{' '}
                  <Link href="/cart" className="font-semibold underline underline-offset-2">
                    View bag
                  </Link>
                </>
              )}
            </p>

            {drop.description && (
              <section className="mt-6 border-t border-[#D7D4CC] pt-5">
                <h2 className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#0F0F10]">Description</h2>
                <p className="mt-2 whitespace-pre-line text-[15px] leading-7 text-[#2C2C2F]">{drop.description}</p>
              </section>
            )}
            <section className="mt-5 border-t border-[#D7D4CC] pt-5">
              <h2 className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#0F0F10]">Details</h2>
              <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1.5 text-[15px] text-[#2C2C2F]">
                <dt className="text-[#5C5A55]">Fit</dt>
                <dd>{drop.fit}</dd>
                <dt className="text-[#5C5A55]">Fabric</dt>
                <dd>{drop.fabric}</dd>
                <dt className="text-[#5C5A55]">Access</dt>
                <dd>KOVENIK members only</dd>
              </dl>
            </section>
          </div>
        </div>
      </div>

      {lightbox !== null && images[lightbox] && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${drop.name} photo`}
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={images[lightbox]} alt={drop.name} className="max-h-full max-w-full object-contain" />
        </div>
      )}
    </main>
  );
}
