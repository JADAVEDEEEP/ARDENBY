'use client';

import {
  User,
  ShoppingBag,
  Heart,
  MapPin,
  Ticket,
  ShieldCheck,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import type { Section, UserProfile } from './types';

export const navItems = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'orders', label: 'My Orders', icon: ShoppingBag },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
  { id: 'coupons', label: 'Coupons', icon: Ticket },
  { id: 'account', label: 'Account Details', icon: User },
  { id: 'security', label: 'Security', icon: ShieldCheck },
] as const;

interface Props {
  user: UserProfile;
  displayName: string;
  initial: string;
  activeSection: Section;
  onSectionChange: (section: Section) => void;
  onLogout: () => void;
  mobile?: boolean;
}

export function ProfileNavigation({
  user,
  displayName,
  initial,
  activeSection,
  onSectionChange,
  onLogout,
  mobile = false,
}: Props) {
  if (mobile) {
    return (
      <div className="mb-6 overflow-x-auto lg:hidden">
        <div className="flex min-w-max border-b border-[#0A0A0A]">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onSectionChange(item.id)}
              className={`whitespace-nowrap border-b-2 px-4 pb-4 text-[13px] uppercase tracking-[0.14em] ${
                activeSection === item.id
                  ? 'border-[#E5E5E5] text-[#FFFFFF]'
                  : 'border-transparent text-[#6B6B6B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="border-y border-[#0A0A0A] py-4">
        <div className="mb-4 flex items-center gap-4 px-1">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E5E5E5] text-base text-[#0A0A0A]">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold uppercase tracking-[0.08em]">
              {displayName}
            </p>
            <p className="mt-1 truncate text-[13px] text-[#6B6B6B]">{user.email}</p>
          </div>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSectionChange(item.id)}
                className={`group relative flex w-full items-center gap-4 border-b border-[#0A0A0A] px-1 py-4 text-left transition ${
                  active ? 'text-[#FFFFFF]' : 'text-[#6B6B6B] hover:text-[#FFFFFF]'
                }`}
              >
                <span className={`absolute left-0 h-4 w-px transition ${
                  active ? 'bg-[#D5001C]' : 'bg-transparent group-hover:brightness-90'
                }`} />
                <Icon className={`ml-2 h-[15px] w-[15px] ${active ? 'text-[#D5001C]' : ''}`} strokeWidth={1.5} />
                <span className="text-[13px] uppercase tracking-[0.13em]">{item.label}</span>
                {active && <ChevronRight className="ml-auto h-3.5 w-3.5 text-[#D5001C]" />}
              </button>
            );
          })}
        </nav>

        <button
          onClick={onLogout}
          className="mt-4 flex w-full items-center gap-4 px-1 py-4 text-left text-[13px] uppercase tracking-[0.13em] text-[#D5001C] transition hover:text-[#D5001C]"
        >
          <LogOut className="ml-2 h-[15px] w-[15px]" strokeWidth={1.5} />
          Logout
        </button>
      </div>
    </aside>
  );
}
