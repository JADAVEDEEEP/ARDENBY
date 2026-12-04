'use client';

import { AlertCircle, ShieldCheck, X } from 'lucide-react';
import type { UserProfile } from './types';

export function ProfileHeader({ user, displayName }: { user: UserProfile; displayName: string }) {
  return (
    <header className="mb-8 border-b border-[#2A2A2A] pb-6 sm:mb-9 sm:pb-8">
      <p className="text-[13px] font-medium uppercase tracking-[0.34em] text-[#E10600]">
        KOVENIK / PRIVATE ACCOUNT
      </p>
      <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[36px] leading-none tracking-[-0.03em] sm:text-[48px] lg:text-[56px]">
            My Account
          </h1>
          <p className="mt-4 max-w-xl text-[13px] leading-6 text-[#2A2A2A]">
           account settings.
          </p>
        </div>
        <div className="hidden border-l border-[#2A2A2A] pl-6 text-right sm:block">
          <p className="text-[13px] uppercase tracking-[0.22em] text-[#E10600]">Customer</p>
          <p className="mt-1 text-sm font-medium">{displayName}</p>
          <p className="mt-1 text-[13px] text-[#2A2A2A]">{user.email}</p>
        </div>
      </div>
    </header>
  );
}

export function ProfileFeedback({
  error,
  message,
  onClear,
}: {
  error: string;
  message: string;
  onClear: () => void;
}) {
  if (!error && !message) return null;

  return (
    <div role={error ? 'alert' : 'status'}
      className={`mb-6 flex items-center gap-4 rounded-md border px-4 py-4 text-[15px] ${
      error ? 'border-[#E10600] bg-white text-[#E10600]' : 'border-[#0A0A0A] bg-[#F5F5F5] text-[#0A0A0A]'
    }`}>
      {error ? <AlertCircle className="h-4 w-4 shrink-0" /> : <ShieldCheck className="h-4 w-4 shrink-0" />}
      <span>{error || message}</span>
      <button type="button" className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center" onClick={onClear} aria-label="Dismiss message">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
