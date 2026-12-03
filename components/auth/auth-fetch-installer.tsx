'use client';

import { installAuthFetch } from '@/lib/auth-session';

// Installed when this module loads (before any component effect can call the API), so every
// request to the shop API gets cookie credentials, the CSRF header and silent session renewal
// in cookie mode. In token mode the wrapper does nothing. See lib/auth-session.ts.
installAuthFetch();

export function AuthFetchInstaller() {
  return null;
}
