'use client';

import { X } from 'lucide-react';
import Link from 'next/link';
import { forwardRef, useEffect, useMemo, useState } from 'react';

import { useProductMemberPrice } from '@/components/membership/member-price-tag';
import { cdnImage } from '@/lib/cdn-image';
import type { Drop } from '@/lib/drops-api';
import { discountPercent, formatINR } from '@/lib/format';
import { useCartStore } from '@/store/cart-store';
import type { SpotlightItem } from './SpotlightStage';

import s from './shop-the-look.module.css';

export type LookItem = SpotlightItem & { drop: Drop };

const inStock = (v: { inventory: number | string }) => Number(v.inventory) > 0;

/** Product details of the chosen model: a right-hand panel on desktop, a bottom sheet on phones. */
const LookPanel = forwardRef<HTMLElement, { item: LookItem; open: boolean; onClose: () => void }>(function LookPanel(
  { item, open, onClose },
  ref,
) {
  const { product, href, drop } = item;
  const colors = useMemo(() => Array.from(new Set(drop.variants.map((v) => v.color))), [drop.variants]);
  const [color, setColor] = useState(colors[0]);
  const [size, setSize] = useState<string | null>(null);
  const [note, setNote] = useState<'pick' | 'added' | null>(null);
  const [busy, setBusy] = useState(false);
  const addItem = useCartStore((st) => st.addItem);

  useEffect(() => {
    setColor(colors[0]);
    setSize(null);
    setNote(null);
  }, [drop.id, colors]);

  const price = Number(product.price ?? 0);
  const member = useProductMemberPrice(product.id, price);
  const shown = member ? Math.round(member.memberPrice) : price;
  const mrp = Number(product.mrp);
  const was = member ? price : mrp > price ? mrp : 0;
  const off = was > shown ? discountPercent(was, shown) : 0;

  const options = drop.variants.filter((v) => v.color === color);
  const soldOut = !drop.variants.some(inStock);

  const add = async () => {
    const variant = options.find((v) => v.size === size && inStock(v));
    if (!variant) {
      setNote('pick');
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      // Same line the product page adds. Stock is checked again by the store, which shows its own error.
      const ok = await addItem({
        productId: product.id,
        variantId: variant.id,
        slug: product.slug,
        name: product.name,
        image: product.images?.[0] ?? '',
        size: variant.size,
        color: variant.color,
        price,
        mrp,
      } as unknown as Parameters<typeof addItem>[0]);
      if (ok) setNote('added');
    } finally {
      setBusy(false);
    }
  };

  const images = product.images.slice(0, 4);

  return (
    <aside
      ref={ref}
      className={s.panel}
      data-open={open ? '' : undefined}
      aria-label={`${product.name} details`}
      aria-hidden={!open}
    >
      <button type="button" className={s.close} onClick={onClose} aria-label="Close and go back to all looks" data-close="">
        <X size={22} strokeWidth={1.5} aria-hidden="true" />
      </button>

      <div className={s.shots}>
        {images.map((src, i) => (
          <span key={src} className={s.shot}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cdnImage(src, 400)} alt={`${product.name}, photo ${i + 1}`} width={400} height={600} loading="lazy" draggable={false} />
          </span>
        ))}
        {/* Drops with one photo also get a close-up of the print, cropped from that same photo. */}
        {images.length === 1 && (
          <span className={`${s.shot} ${s.closeUp}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cdnImage(images[0], 900)} alt={`${product.name}, close-up`} width={900} height={1350} loading="lazy" draggable={false} />
          </span>
        )}
      </div>

      <h3 className={s.panelName}>{product.name}</h3>
      <p className={s.panelMeta}>{[drop.fit, drop.fabric, colors.length === 1 ? color : null].filter(Boolean).join(', ')}</p>

      <p className={s.price}>
        <strong>{formatINR(shown)}</strong>
        {off > 0 && (
          <>
            <s>{formatINR(was)}</s>
            <span className={s.off}>{off}% off</span>
          </>
        )}
        {member && <span className={s.memberNote}>Member price</span>}
      </p>

      {colors.length > 1 && (
        <div className={s.choices} role="group" aria-label="Colour">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === color}
              onClick={() => {
                setColor(c);
                setSize(null);
                setNote(null);
              }}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <div className={s.choices} role="group" aria-label="Size">
        {options.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={v.size === size}
            disabled={!inStock(v)}
            onClick={() => {
              setSize(v.size);
              setNote(null);
            }}
          >
            {v.size}
          </button>
        ))}
      </div>

      <button type="button" className={`kv-btn-primary ${s.add}`} onClick={add} disabled={busy || soldOut}>
        {soldOut ? 'Sold out' : busy ? 'Adding' : 'Add to Bag'}
      </button>
      <p className={s.note} role="status">
        {note === 'pick' && 'Choose a size first.'}
        {note === 'added' && (
          <>
            Added to your bag. <Link href="/cart">View bag</Link>
          </>
        )}
      </p>
      <Link href={href} className={s.more}>
        View full details
      </Link>
    </aside>
  );
});

export default LookPanel;
