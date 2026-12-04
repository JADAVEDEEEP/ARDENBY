'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { apiRequest } from '@/app/checkout/_components/shared';

type Line = { description: string; hsn: string; quantity: number; taxableValue: number; ratePct: number; cgst: number; sgst: number; igst: number; total: number };
type Invoice = {
  provisional: boolean; invoiceNumber: string; invoiceDate: string; orderNumber: string;
  seller: { legalName: string; gstin: string; address: string; state: string; stateCode: string };
  buyer: { name: string; address: string };
  placeOfSupply: string; supplyType: string; lines: Line[];
  totals: { taxableValue: number; cgst: number; sgst: number; igst: number; totalGst: number; shipping: number; codFee: number; invoiceTotal: number };
};

const money = (n: number) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InvoicePage() {
  const { id } = useParams<{ id: string }>();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest(`/api/orders/${id}/invoice`)
      .then((data) => setInvoice(data.invoice))
      .catch((e) => setError(e?.message === 'AUTH_REQUIRED' ? 'Please sign in to view this invoice.' : e?.message || 'Could not load the invoice.'));
  }, [id]);

  if (error) return <main style={{ padding: 32 }}><p role="alert">{error}</p><Link href="/profile?section=orders">Back to my orders</Link></main>;
  if (!invoice) return <main style={{ padding: 32 }}><p role="status">Loading invoice…</p></main>;

  const inter = invoice.totals.igst > 0;
  const cell = { padding: '8px 6px', borderBottom: '1px solid #ddd', textAlign: 'right' as const };
  return (
    <main style={{ maxWidth: 860, margin: '0 auto', padding: 24, fontFamily: 'Inter, sans-serif', color: '#0A0A0A' }}>
      <div className="no-print" style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <Link href={`/orders/${id}`}>← Back to order</Link>
        <button type="button" onClick={() => window.print()}>Print / save as PDF</button>
      </div>
      <style>{'@media print{.no-print{display:none!important}}'}</style>
      <h1 style={{ fontSize: 22, fontWeight: 700 }}>{invoice.provisional ? 'Order summary (provisional)' : 'Tax invoice'}</h1>
      {invoice.provisional && <p style={{ fontSize: 13 }}>This is not yet a numbered GST invoice.</p>}
      <p>Invoice no: <strong>{invoice.invoiceNumber}</strong> · Date: {invoice.invoiceDate} · Order: {invoice.orderNumber}</p>
      <p><strong>Sold by:</strong> {invoice.seller.legalName}, {invoice.seller.address} · GSTIN {invoice.seller.gstin} · State {invoice.seller.state} ({invoice.seller.stateCode})</p>
      <p><strong>Billed / shipped to:</strong> {invoice.buyer.name}, {invoice.buyer.address}</p>
      <p>Place of supply: {invoice.placeOfSupply} · {invoice.supplyType}</p>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead><tr>{['Item', 'HSN', 'Qty', 'Taxable', 'GST %', inter ? 'IGST' : 'CGST', ...(inter ? [] : ['SGST']), 'Total'].map((h, i) => <th key={h} style={{ ...cell, textAlign: i === 0 ? 'left' : 'right' }}>{h}</th>)}</tr></thead>
          <tbody>{invoice.lines.map((l, i) => (
            <tr key={i}><td style={{ ...cell, textAlign: 'left' }}>{l.description}</td><td style={cell}>{l.hsn}</td><td style={cell}>{l.quantity}</td><td style={cell}>{money(l.taxableValue)}</td><td style={cell}>{l.ratePct}%</td>
              <td style={cell}>{money(inter ? l.igst : l.cgst)}</td>{!inter && <td style={cell}>{money(l.sgst)}</td>}<td style={cell}>{money(l.total)}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p style={{ textAlign: 'right', lineHeight: 1.8 }}>
        Taxable value {money(invoice.totals.taxableValue)} · Total GST {money(invoice.totals.totalGst)}<br />
        Shipping {money(invoice.totals.shipping)}{invoice.totals.codFee > 0 && <> · COD fee {money(invoice.totals.codFee)}</>}<br />
        <strong>Invoice total {money(invoice.totals.invoiceTotal)}</strong>
      </p>
    </main>
  );
}
