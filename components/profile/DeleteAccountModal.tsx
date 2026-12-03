'use client';

import type { useProfile } from '../../hooks/use-profile';
import { AlertCircle, Eye, EyeOff, Loader2, X, ShieldAlert } from 'lucide-react';

type ProfileState = ReturnType<typeof useProfile>;

export function DeleteAccountModal({ profile }: { profile: ProfileState }) {
  if (!profile.showDeleteModal) return null;

  const close = () => {
    if (!profile.deleteLoading) {
      profile.setShowDeleteModal(false);
      profile.setDeletePassword('');
      profile.setError('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kv-delete-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 px-4 backdrop-blur-md"
    >
      <div className="kv-metal w-full max-w-md">
        <div className="p-6 sm:p-8">
          <button
            type="button"
            onClick={close}
            disabled={profile.deleteLoading}
            aria-label="Close"
            className="kv-disc absolute right-4 top-4 h-11 w-11 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>

          <span className="kv-disc mb-6 h-12 w-12">
            <ShieldAlert className="h-5 w-5 text-[#E10600]" strokeWidth={1.7} />
          </span>
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#E10600]">KOVENIK — Danger zone</p>
          <h2
            id="kv-delete-title"
            className="mt-4 text-[28px] font-normal leading-tight text-[#0A0A0A]"
            style={{ fontFamily: 'var(--font-inter), system-ui, sans-serif' }}
          >
            Delete your account?
          </h2>
          <p className="mt-4 text-[13px] leading-6 text-[#2A2A2A]">
            This will permanently remove your KOVENIK account access and cannot be reversed.
          </p>

          <div className="my-6 h-px bg-[#E5E5E5]" />

          {profile.isGoogleAccount ? (
            <div className="kv-inner flex items-start gap-4 p-4">
              <ShieldAlert className="mt-1 h-4 w-4 shrink-0 text-[#E10600]" strokeWidth={1.7} />
              <div>
                <p className="kv-label">Google account</p>
                <p className="mt-2 text-[13px] leading-5 text-[#2A2A2A]">
                  You signed in with Google. No password is required to delete this account.
                </p>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="kv-delete-password" className="kv-field-label">
                Enter your password
              </label>
              <div className="relative">
                <input
                  id="kv-delete-password"
                  type={profile.showDeletePassword ? 'text' : 'password'}
                  value={profile.deletePassword}
                  onChange={(e) => {
                    profile.setDeletePassword(e.target.value);
                    profile.setError('');
                  }}
                  placeholder="Your account password"
                  autoComplete="current-password"
                  disabled={profile.deleteLoading}
                  className="kv-input !pr-12"
                />
                <button
                  type="button"
                  onClick={() => profile.setShowDeletePassword((prev) => !prev)}
                  disabled={profile.deleteLoading}
                  aria-label={profile.showDeletePassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-[#2A2A2A] hover:text-[#0A0A0A]"
                >
                  {profile.showDeletePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {profile.error && (
            <div role="alert" className="mt-6 flex items-start gap-4 rounded-xl border border-[#E10600] bg-[#F5F5F5] px-4 py-4 text-[12px] text-[#E10600]">
              <AlertCircle className="mt-1 h-4 w-4 shrink-0" />
              <span className="leading-5">{profile.error}</span>
            </div>
          )}

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button type="button" onClick={close} disabled={profile.deleteLoading} className="kv-btn-ghost">
              Keep Account
            </button>
            <button
              type="button"
              onClick={profile.deleteAccount}
              disabled={profile.deleteLoading || (!profile.isGoogleAccount && !profile.deletePassword.trim())}
              className="kv-btn-danger"
            >
              {profile.deleteLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {profile.deleteLoading ? 'Deleting…' : 'Delete Permanently'}
            </button>
          </div>

          <p className="mt-6 text-center text-[10px] font-medium uppercase tracking-[0.2em] text-[#2A2A2A]">
            This action cannot be undone
          </p>
        </div>
      </div>
    </div>
  );
}
