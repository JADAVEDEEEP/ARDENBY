'use client';

import { useEffect, useState } from 'react';
import { Camera, ImagePlus, Loader2, X } from 'lucide-react';

import { getAdminToken } from '@/components/admin/admin-auth';
import { btnOutline } from '@/components/admin/ui';
import { apiUrl } from '@/lib/api-url';
import { cn } from '@/lib/utils';
import type { Draft } from './types';

const MAX_PHOTOS = 6;
const rupees = (value: number) => `₹${value.toLocaleString('en-IN')}`;

/** A photo waiting in the admin's session. Only this admin may read it, so it is fetched with their login. */
function DraftPhoto({ id, alt, className }: { id: string; alt: string; className?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let url = '';
    let gone = false;
    const token = getAdminToken();
    fetch(apiUrl(`/api/admin/agent/photos/${id}`), { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('no photo'))))
      .then((blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => {});
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return (
    <span className={cn('block overflow-hidden bg-[#ECEDF3]', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a private blob, which next/image cannot load */}
      {src && <img src={src} alt={alt} className="h-full w-full object-cover" />}
    </span>
  );
}

export function DraftPhotos({ photos, busy, onRemove }: { photos: Draft['photos']; busy?: boolean; onRemove?: (id: string) => void }) {
  if (!photos.length) return null;
  return (
    <ul className="flex flex-wrap gap-3">
      {photos.map((p, i) => (
        <li key={p.id} className="relative">
          <DraftPhoto id={p.id} alt={i === 0 ? 'Main photo' : `Photo ${i + 1}`} className="h-[125px] w-[100px] rounded-lg" />
          {onRemove && (
            <button
              type="button"
              disabled={busy}
              aria-label={`Remove photo ${i + 1}`}
              onClick={() => onRemove(p.id)}
              className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1 outline-none focus-visible:ring-2 focus-visible:ring-[#4338CA] disabled:opacity-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#11162B] text-white">
                <X className="h-4 w-4" />
              </span>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function PhotoArea({ draft, busy, onAdd, onRemove }: { draft: Draft; busy: boolean; onAdd: (files: File[]) => void; onRemove: (id: string) => void }) {
  const [over, setOver] = useState(false);
  const room = MAX_PHOTOS - draft.photos.length;
  const take = (files: FileList | null) => {
    const chosen = Array.from(files ?? []).filter((f) => f.type.startsWith('image/')).slice(0, room);
    if (chosen.length && !busy) onAdd(chosen);
  };
  const chooser = (props: { multiple?: boolean; capture?: 'environment' }) => (
    <input
      type="file"
      accept="image/*"
      className="sr-only"
      disabled={busy}
      {...props}
      onChange={(e) => {
        take(e.target.files);
        e.target.value = '';
      }}
    />
  );
  return (
    <div className="space-y-3">
      {room > 0 && (
        <>
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              take(e.dataTransfer.files);
            }}
            className={cn(
              'flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-[#F5F6FA] px-4 py-6 text-center focus-within:ring-2 focus-within:ring-[#4338CA]',
              over ? 'border-[#4338CA]' : 'border-[#5A6075]'
            )}
          >
            {chooser({ multiple: true })}
            {busy ? <Loader2 className="h-9 w-9 animate-spin text-[#4338CA]" aria-hidden="true" /> : <ImagePlus className="h-9 w-9 text-[#4338CA]" aria-hidden="true" />}
            <span className="text-[17px] font-semibold text-[#11162B]">{busy ? 'Adding photos' : 'Choose photos'}</span>
            <span className="text-[14px] text-[#5A6075]">The first one is the main photo. {room} more can be added.</span>
          </label>
          <label className={cn(btnOutline, 'relative flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 focus-within:ring-2 focus-within:ring-[#4338CA] md:hidden')}>
            {chooser({ capture: 'environment' })}
            <Camera className="h-5 w-5" aria-hidden="true" />
            Take a photo
          </label>
        </>
      )}
      <DraftPhotos photos={draft.photos} busy={busy} onRemove={onRemove} />
    </div>
  );
}

/** The new product as it fills in, field by field. */
export function DraftCard({ draft, busy, onAdd, onRemove }: { draft: Draft; busy: boolean; onAdd: (files: File[]) => void; onRemove: (id: string) => void }) {
  const known = draft.stock.filter((s) => s.stock !== null);
  const stocks = Array.from(new Set(known.map((s) => s.stock)));
  const stock = !known.length
    ? null
    : known.length === draft.stock.length && stocks.length === 1
      ? `${stocks[0]} in every size`
      : known.map((s) => `${draft.colours.length > 1 ? `${s.color} ` : ''}${s.size} ${s.stock}`).join(', ');
  const rows: [Draft['step'], string, string | null][] = [
    ['name', 'Name', draft.name],
    ['category', 'Category', draft.category],
    ['price', 'Price', draft.price === null ? null : rupees(draft.price)],
    ['mrp', 'MRP', draft.mrp === null ? null : rupees(draft.mrp)],
    ['sizes', 'Sizes', draft.sizes.join(', ') || null],
    ['colours', 'Colour', draft.colours.join(', ') || null],
    ['stock', 'Stock', stock],
    ['fabric', 'Fabric', draft.fabric],
    ['description', 'Description', draft.description],
  ];
  return (
    <section aria-label="New product" className="rounded-xl border border-[#E3E5EE] bg-white p-4 sm:p-5">
      <h2 className="text-[16px] font-bold text-[#11162B]">New product</h2>
      {draft.step === 'photos' && (
        <div className="mt-3">
          <PhotoArea draft={draft} busy={busy} onAdd={onAdd} onRemove={onRemove} />
        </div>
      )}
      <dl className="mt-3 text-[15px]">
        {rows.map(([step, label, value]) => (
          <div key={step} className={cn('flex gap-3 rounded-md px-2 py-1.5', draft.step === step && 'bg-[#EEEDFB]')}>
            <dt className="w-24 shrink-0 text-[#5A6075] sm:w-32">{label}</dt>
            <dd className={cn('min-w-0 break-words', value ? 'font-semibold text-[#11162B]' : 'text-[#5A6075]')}>{value ?? (draft.step === step ? 'Say it now' : '-')}</dd>
          </div>
        ))}
      </dl>
      {draft.step !== 'photos' && draft.photos.length > 0 && (
        <div className="mt-3">
          <DraftPhotos photos={draft.photos} />
        </div>
      )}
    </section>
  );
}
