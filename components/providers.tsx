'use client';

import { ReactNode } from 'react';
import '@/components/auth/auth-fetch-installer';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { WakeApi } from '@/components/wake-api';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={200}>
      {children}
      <WakeApi />
      <Toaster position="top-center" />
    </TooltipProvider>
  );
}
