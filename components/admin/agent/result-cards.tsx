'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Shirt } from 'lucide-react';

import { StatusPill } from '@/components/admin/ui';
import { cn } from '@/lib/utils';
import { AnalysisCard } from './analysis-card';
import type { ListRow, OrderItem, ProductItem, ResultCard, SalesData } from './types';

/** How many rows a card starts with, and how many each "show more" adds. */
export const STEP = 12;
export const cardLength = (card: ResultCard) =>
  card.type === 'products' ? card.products.length : card.type === 'orders' ? card.orders.length : card.type === 'list' ? card.rows.length : card.type === 'analysis' ? card.problems.length : 0;
const LOW_STOCK = 3;
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL'];

const rupees = (value: number) => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const day = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** A product photo, or a quiet placeholder when there is none or it does not load. */
export function Photo({ src, alt, sizes, className }: { src: string | null | undefined; alt: string; sizes: string; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span className={cn('relative block overflow-hidden bg-[#ECEDF3]', className)}>
      {src && broken !== src ? (
        <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" onError={() => setBroken(src)} />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-[#5A6075]" role="img" aria-label={`${alt}: no photo`}>
          <Shirt className="h-8 w-8 max-w-[45%]" strokeWidth={1.5} aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

function More({ shown, of }: { shown: number; of: number }) {
  if (shown >= of) return null;
  return (
    <p className="mt-3 text-[14px] text-[#5A6075]">
      Showing {shown} of {of}. Say “show more”.
    </p>
  );
}

// The number to say: "number 2 ka price 1499 karo".
function RowNumber({ n }: { n: number }) {
  return (
    <span className="flex h-8 min-w-[32px] shrink-0 items-center justify-center rounded-lg bg-[#11162B] px-1.5 text-[16px] font-bold tabular-nums text-white">
      <span className="sr-only">Number </span>
      {n}
    </span>
  );
}

function Sizes({ sizes }: { sizes: ProductItem['sizes'] }) {
  if (!sizes.length) return <span className="text-[13px] text-[#5A6075]">No sizes added</span>;
  const colours = new Set(sizes.map((s) => s.color)).size;
  const rank = (size: string) => (SIZE_ORDER.indexOf(size.toUpperCase()) + 1 || 99);
  const sorted = [...sizes].sort((a, b) => a.color.localeCompare(b.color) || rank(a.size) - rank(b.size));
  return (
    <span className="flex flex-wrap gap-1.5">
      {sorted.map((s, i) => (
        <span
          key={i}
          className={cn(
            'rounded-md px-1.5 py-0.5 text-[13px] tabular-nums',
            s.stock <= 0
              ? 'bg-[#FBE3DF] font-semibold text-[#9A2C1F]'
              : s.stock <= LOW_STOCK
                ? 'bg-[#FFF0CC] font-semibold text-[#7A4F00]'
                : 'bg-[#F5F6FA] text-[#11162B]'
          )}
        >
          {colours > 1 && `${s.color} `}
          {s.size} {s.stock <= 0 ? 'sold out' : s.stock}
          {s.stock > 0 && s.stock <= LOW_STOCK && ' left'}
        </span>
      ))}
    </span>
  );
}

function Products({ products, numbered, limit }: { products: ProductItem[]; numbered?: boolean; limit: number }) {
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
        {products.slice(0, limit).map((p, i) => (
          <li key={p.slug} className="relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E3E5EE] bg-white">
            {numbered && (
              <span className="absolute left-2 top-2 z-10 flex h-11 min-w-[44px] items-center justify-center rounded-lg bg-[#11162B] px-2 text-[22px] font-bold tabular-nums text-white">
                <span className="sr-only">Number </span>
                {i + 1}
              </span>
            )}
            <Photo src={p.image} alt={p.name} sizes="(min-width: 1280px) 240px, (min-width: 768px) 30vw, 45vw" className="aspect-[4/5] w-full" />
            <div className="flex flex-1 flex-col gap-2 p-3">
              <p className="line-clamp-2 break-words text-[15px] font-semibold leading-snug text-[#11162B]">{p.name}</p>
              <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                <strong className="text-[16px] text-[#11162B]">{rupees(p.price)}</strong>
                {p.mrp > p.price && (
                  <s className="text-[14px] text-[#5A6075]">
                    <span className="sr-only">MRP </span>
                    {rupees(p.mrp)}
                  </s>
                )}
              </p>
              <div className="mt-auto">
                <Sizes sizes={p.sizes} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <More shown={Math.min(limit, products.length)} of={products.length} />
    </>
  );
}

const ORDER_TONE: Record<string, 'success' | 'warning' | 'error' | 'neutral' | 'accent'> = {
  Delivered: 'success', Processing: 'warning', Confirmed: 'accent', Packed: 'accent', Shipped: 'accent', Cancelled: 'error',
};

function Orders({ orders, limit }: { orders: OrderItem[]; limit: number }) {
  return (
    <>
      <ul className="divide-y divide-[#E3E5EE] rounded-xl border border-[#E3E5EE] bg-white">
        {orders.slice(0, limit).map((o, i) => (
          <li key={o.orderNumber || i} className="flex items-start justify-between gap-3 px-4 py-3 sm:items-center">
            {orders.length > 1 && <RowNumber n={i + 1} />}
            <div className="min-w-0 flex-1 text-[14px] text-[#5A6075]">
              <p className="break-all text-[15px] font-semibold text-[#11162B]">{o.orderNumber}</p>
              <p className="break-words">
                {[o.customer, `${o.items} item${o.items === 1 ? '' : 's'}`, o.placedAt && day(o.placedAt)].filter(Boolean).join(', ')}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
              <div className="text-right">
                <p className="text-[15px] font-semibold tabular-nums text-[#11162B]">{rupees(o.total)}</p>
                <p className="text-[13px] text-[#5A6075]">{[o.payment, o.paymentStatus].filter(Boolean).join(', ')}</p>
              </div>
              <span className="sm:w-28 sm:text-right">
                <StatusPill tone={ORDER_TONE[o.status] ?? 'neutral'}>{o.status}</StatusPill>
              </span>
            </div>
          </li>
        ))}
      </ul>
      <More shown={Math.min(limit, orders.length)} of={orders.length} />
    </>
  );
}

function Sales({ data }: { data: SalesData }) {
  const numbers = [
    { label: 'Orders', value: data.orders.toLocaleString('en-IN') },
    { label: 'Average order', value: rupees(Math.round(data.average)) },
    { label: 'Cancelled', value: data.cancelled.toLocaleString('en-IN') },
  ];
  const range = data.from && data.to ? (data.from === data.to ? day(data.from) : `${day(data.from)} to ${day(data.to)}`) : '';
  return (
    <div className="rounded-xl border border-[#E3E5EE] bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <p className="text-[14px] text-[#5A6075]">Sales{range && `, ${range}`}</p>
          <p className="mt-1 text-[40px] font-bold leading-none tracking-tight tabular-nums text-[#11162B] sm:text-[52px]">{rupees(data.revenue)}</p>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {numbers.map((n) => (
            <div key={n.label} className="flex flex-col-reverse">
              <dt className="text-[14px] text-[#5A6075]">{n.label}</dt>
              <dd className="text-[22px] font-bold tabular-nums text-[#11162B]">{n.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {data.topProducts.length > 0 && (
        <div className="mt-6 border-t border-[#E3E5EE] pt-4">
          <h3 className="text-[15px] font-semibold text-[#11162B]">Top products</h3>
          <ol className="mt-3 space-y-3">
            {data.topProducts.map((p, i) => (
              <li key={i} className="flex items-center gap-3 text-[15px]">
                <Photo src={p.image} alt={p.name} sizes="48px" className="h-14 w-11 shrink-0 rounded-md" />
                <span className="min-w-0 flex-1 break-words text-[#11162B]">{p.name}</span>
                <span className="shrink-0 text-right tabular-nums">
                  <strong className="block text-[#11162B]">{p.units} sold</strong>
                  <span className="text-[14px] text-[#5A6075]">{rupees(p.revenue)}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {data.alerts.length > 0 && (
        <ul className="mt-5 space-y-1 border-t border-[#E3E5EE] pt-4 text-[14px] font-medium text-[#7A4F00]">
          {data.alerts.map((alert) => (
            <li key={alert}>{alert}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Rows({ title, rows, numbered, limit }: { title: string; rows: ListRow[]; numbered: boolean; limit: number }) {
  return (
    <>
      <h3 className="mb-2 text-[15px] font-semibold text-[#11162B]">{title}</h3>
      <ul className="divide-y divide-[#E3E5EE] rounded-xl border border-[#E3E5EE] bg-white">
        {rows.slice(0, limit).map((row, i) => (
          <li key={i} className="flex items-start gap-3 px-4 py-3">
            {numbered && <RowNumber n={i + 1} />}
            {row.image && (
              <Photo src={row.image} alt={row.title} sizes={row.wide ? '128px' : '56px'} className={cn('shrink-0 rounded-md', row.wide ? 'h-14 w-24 sm:h-[72px] sm:w-32' : 'h-[70px] w-14')} />
            )}
            <div className="min-w-0 flex-1 text-[14px] text-[#5A6075]">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="min-w-0 break-words text-[15px] font-semibold text-[#11162B]">{row.title}</p>
                {row.status && <StatusPill tone={row.tone}>{row.status}</StatusPill>}
              </div>
              {row.lines.map((line, j) => (
                <p key={j} className="mt-0.5 break-words">
                  {line}
                </p>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <More shown={Math.min(limit, rows.length)} of={rows.length} />
    </>
  );
}

export function ResultCards({ card, limit, onFix, busy }: { card: ResultCard; limit: number; onFix?: (n: number) => void; busy?: boolean }) {
  if (card.type === 'analysis') return <AnalysisCard data={card} limit={limit} onFix={onFix} busy={busy} />;
  if (card.type === 'products') return <Products products={card.products} numbered={card.numbered} limit={limit} />;
  if (card.type === 'orders') return <Orders orders={card.orders} limit={limit} />;
  if (card.type === 'list') return <Rows title={card.title} rows={card.rows} numbered={card.numbered} limit={limit} />;
  return <Sales data={card} />;
}
