'use client';

import React from 'react';

export function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-[#0A0A0A] border border-[#0A0A0A] rounded-2xl p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl">{title}</h2>
          {subtitle && <p className="text-[13px] text-[#6B6B6B] mt-1">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: React.ElementType;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-16 text-center border border-dashed border-[#0A0A0A] rounded-xl">
      <Icon className="w-8 h-8 mx-auto text-ds-signal" />
      <h3 className="text-xl mt-4">{title}</h3>
      <p className="text-[13px] text-[#6B6B6B] mt-2">{text}</p>
      {action && onAction && (
        <button onClick={onAction} className="mt-6 bg-[#E5E5E5] text-[#0A0A0A] px-6 py-2 rounded-lg text-[13px]">
          {action}
        </button>
      )}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[13px] uppercase tracking-wider text-ds-signal">{label}</p>
      <p className="text-[13px] font-semibold mt-1 break-words">{value}</p>
    </div>
  );
}

export function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[13px] uppercase tracking-wider text-ds-signal">{label}</p>
      <p className="text-sm mt-1">{value}</p>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-[13px]">
      <span className="block mb-2 text-[#6B6B6B]">{label}</span>
      {children}
    </label>
  );
}
