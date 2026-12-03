// Browser side of cookie sessions.
//
// In COOKIE mode the API puts the session in HttpOnly cookies that page scripts cannot read,
// so an XSS bug cannot steal a login. Every API request is sent with credentials, writes
// carry the CSRF token, and an expired access cookie is renewed through /api/auth/refresh
// (one request at a time, then the original request is retried once).
//
// localStorage still holds a PLACEHOLDER ("cookie-session") under the old key, so the many
// "is someone signed in?" checks around the site keep working without holding any secret.
//
// Mode selection (safe by default):
//   NEXT_PUBLIC_AUTH_MODE=cookie | token   forces a mode
//   otherwise: cookie when the API is on the same site as the page (api.kovenik.in for
//   kovenik.in, or localhost), token otherwise. A cross-site API (kovenik.in -> onrender.com)
//   cannot set first-party cookies, so the site keeps working in the old mode until the API is
//   served from a subdomain of the shop's own domain.

import { API_URL } from '@/lib/api-url';

export const SESSION_PLACEHOLDER = 'cookie-session';
const CSRF_COOKIE = 'kv_csrf';
const CSRF_STORAGE_KEY = 'kv_csrf';

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
};

const isLocal = (host: string) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';

/** Same registrable domain (last two labels; good for kovenik.in / api.kovenik.in). */
export const sameSite = (pageHost: string, apiHost: string) => {
  if (!pageHost || !apiHost) return false;
  if (isLocal(pageHost) && isLocal(apiHost)) return true;
  if (pageHost === apiHost) return true;
  const root = (host: string) => host.split('.').slice(-2).join('.');
  return host_ok(pageHost) && host_ok(apiHost) && root(pageHost) === root(apiHost);
};
const host_ok = (host: string) => host.includes('.') && !/^\d+(\.\d+){3}$/.test(host);

export type AuthMode = 'cookie' | 'token';

export function resolveAuthMode(
  env: string | undefined = process.env.NEXT_PUBLIC_AUTH_MODE,
  pageHost: string = typeof window !== 'undefined' ? window.location?.hostname || '' : '',
  apiUrl: string = API_URL
): AuthMode {
  const forced = String(env || '').toLowerCase();
  if (forced === 'cookie' || forced === 'token') return forced;
  return sameSite(pageHost.toLowerCase(), hostOf(apiUrl)) ? 'cookie' : 'token';
}

export const isCookieMode = () => resolveAuthMode() === 'cookie';

// ------------------------------------------------------------------- CSRF -----

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  for (const part of document.cookie.split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return part.slice(index + 1).trim();
      }
    }
  }
  return null;
}

/** The CSRF token is not a secret from scripts (they can already call the API), so it may live in storage. */
export const getCsrfToken = (): string | null => {
  const fromCookie = readCookie(CSRF_COOKIE);
  if (fromCookie) return fromCookie;
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(CSRF_STORAGE_KEY) : null;
  } catch {
    return null;
  }
};

export const rememberCsrf = (token?: string | null) => {
  if (!token) return;
  try {
    localStorage.setItem(CSRF_STORAGE_KEY, token);
  } catch {
    // Private mode: the cookie copy (same site) is used instead.
  }
};

/**
 * What to keep under the old token key after a sign-in response: the real token (token mode)
 * or the placeholder (cookie mode). Also remembers the CSRF token.
 */
export function tokenFromSignIn(response: any): string | undefined {
  const body = response?.data && typeof response.data === 'object' ? response.data : {};
  if (response?.session === 'cookie' || body.session === 'cookie') {
    rememberCsrf(response.csrfToken || body.csrfToken);
    return SESSION_PLACEHOLDER;
  }
  return response?.token || response?.accessToken || response?.jwt || body.token || body.accessToken || undefined;
}

// -------------------------------------------------------------- fetch wrapper --

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
const AUTH_PATHS = ['/api/auth/refresh', '/api/auth/logout', '/api/auth/verify-otp', '/api/auth/google', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/auth/resend-otp'];

let refreshing: Promise<boolean> | null = null;

async function refreshSession(original: typeof fetch): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const response = await original(`${API_URL}/api/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Auth-Mode': 'cookie' },
          });
          if (response.ok) {
            const data = await response.clone().json().catch(() => ({}));
            rememberCsrf(data?.csrfToken);
            return true;
          }
          // Another tab rotated the cookie a moment ago: wait, then the shared cookie is current.
          const data = await response.clone().json().catch(() => ({}));
          if (response.status === 409 && data?.code === 'REFRESH_RACE') {
            await new Promise((resolve) => setTimeout(resolve, 400));
            continue;
          }
          return false;
        } catch {
          return false;
        }
      }
      return true;
    })().finally(() => {
      // Cleared as soon as it settles: a later 401 must start a fresh refresh, not reuse a stale result.
      refreshing = null;
    });
  }
  return refreshing;
}

const urlOf = (input: RequestInfo | URL): string => {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  return (input as Request).url;
};

const isApiCall = (input: RequestInfo | URL) => {
  const url = urlOf(input);
  return Boolean(API_URL) && url.startsWith(API_URL + '/');
};

const pathOf = (input: RequestInfo | URL) => {
  try {
    return new URL(urlOf(input)).pathname;
  } catch {
    return '';
  }
};

/**
 * Wraps fetch for API calls in cookie mode. Exported for tests; installAuthFetch() applies it
 * to window.fetch.
 */
export function wrapFetch(original: typeof fetch, cookieMode: () => boolean = isCookieMode): typeof fetch {
  return async function authFetch(input: RequestInfo | URL, init?: RequestInit) {
    if (!cookieMode() || !isApiCall(input)) return original(input, init);

    const build = (): [RequestInfo | URL, RequestInit] => {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      if (headers.get('Authorization') === `Bearer ${SESSION_PLACEHOLDER}`) headers.delete('Authorization');
      headers.set('X-Auth-Mode', 'cookie');
      const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
      if (!SAFE.has(method)) {
        const csrf = getCsrfToken();
        if (csrf) headers.set('X-CSRF-Token', csrf);
      }
      return [input instanceof Request ? input.clone() : input, { ...init, headers, credentials: 'include' }];
    };

    const [firstInput, firstInit] = build();
    const response = await original(firstInput, firstInit);

    const path = pathOf(input);
    const signedIn =
      typeof localStorage !== 'undefined' &&
      Boolean(localStorage.getItem('ardenby_token') || localStorage.getItem('ardenby_admin_token'));
    const shouldRefresh =
      response.status === 401 && signedIn && !AUTH_PATHS.includes(path) && path !== '/api/auth';

    if (!shouldRefresh) return response;

    if (!(await refreshSession(original))) return response;
    const [retryInput, retryInit] = build();
    return original(retryInput, retryInit);
  } as typeof fetch;
}

/** Call once in the browser (see components/auth/auth-fetch-installer.tsx). */
export function installAuthFetch() {
  if (typeof window === 'undefined') return;
  const w = window as any;
  if (w.__kvAuthFetch) return;
  w.__kvAuthFetch = true;
  w.fetch = wrapFetch(window.fetch.bind(window));
}

/** Ends the session on the server (revokes the refresh token, clears the cookies). Never throws. */
export async function serverSignOut() {
  if (typeof window === 'undefined' || !isCookieMode()) return;
  try {
    await fetch(`${API_URL}/api/auth/logout`, { method: 'POST', credentials: 'include', headers: { 'X-Auth-Mode': 'cookie' } });
  } catch {
    // The cookies also expire on their own.
  }
  try {
    localStorage.removeItem(CSRF_STORAGE_KEY);
  } catch {
    // ignore
  }
}
