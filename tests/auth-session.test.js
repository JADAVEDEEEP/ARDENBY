// Cookie-session client logic: mode selection, the fetch wrapper (credentials, CSRF header,
// placeholder stripping, one silent refresh + retry) and that nothing secret is kept in storage.
// The real module is loaded; only fetch and browser storage are simulated.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const Module = require('module');

const frontendRoot = path.join(__dirname, '..');

function makeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    keys: () => [...data.keys()],
  };
}

globalThis.window = new EventTarget();
globalThis.window.location = { hostname: 'localhost', search: '' };
globalThis.localStorage = makeStorage();
globalThis.sessionStorage = makeStorage();
globalThis.document = { cookie: '' };

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith('@/')) return originalResolve.call(this, path.join(frontendRoot, request.slice(2)), ...rest);
  return originalResolve.call(this, request, ...rest);
};
require(path.join(frontendRoot, 'node_modules', 'sucrase', 'register'));

const session = require(path.join(frontendRoot, 'lib', 'auth-session.ts'));
const { API_URL } = require(path.join(frontendRoot, 'lib', 'api-url.ts'));

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test.beforeEach(() => {
  localStorage.clear();
  document.cookie = '';
});

test('mode: cookie only when the API is on the same site as the page', () => {
  const { resolveAuthMode, sameSite } = session;
  assert.equal(resolveAuthMode(undefined, 'kovenik.in', 'https://api.kovenik.in'), 'cookie');
  assert.equal(resolveAuthMode(undefined, 'www.kovenik.in', 'https://api.kovenik.in'), 'cookie');
  assert.equal(resolveAuthMode(undefined, 'localhost', 'http://localhost:5000'), 'cookie');
  // Cross-site API: first-party cookies are impossible, so the old mode keeps the shop working.
  assert.equal(resolveAuthMode(undefined, 'kovenik.in', 'https://ardernby-backend.onrender.com'), 'token');
  assert.equal(resolveAuthMode(undefined, 'ardenby.vercel.app', 'https://ardernby-backend.onrender.com'), 'token');
  // Explicit override wins either way.
  assert.equal(resolveAuthMode('token', 'kovenik.in', 'https://api.kovenik.in'), 'token');
  assert.equal(resolveAuthMode('cookie', 'kovenik.in', 'https://x.onrender.com'), 'cookie');
  assert.equal(sameSite('evil-kovenik.in', 'api.kovenik.in'), false);
  assert.equal(sameSite('', 'api.kovenik.in'), false);
});

test('sign-in response: cookie mode keeps only a placeholder, token mode keeps the token', () => {
  const cookie = session.tokenFromSignIn({ session: 'cookie', csrfToken: 'csrf-123', user: { id: 1 } });
  assert.equal(cookie, 'cookie-session');
  assert.equal(localStorage.getItem('kv_csrf'), 'csrf-123');
  assert.ok(!localStorage.keys().some((k) => /token|jwt/i.test(k) && localStorage.getItem(k) !== 'csrf-123'));

  assert.equal(session.tokenFromSignIn({ token: 'abc.def.ghi' }), 'abc.def.ghi');
  assert.equal(session.tokenFromSignIn({ data: { accessToken: 'zzz' } }), 'zzz');
  assert.equal(session.tokenFromSignIn({}), undefined);
});

test('wrapper: API calls get credentials, the mode header and the CSRF token; the placeholder Bearer is dropped', async () => {
  const seen = [];
  const original = async (input, init) => { seen.push({ input, init }); return json(200, { ok: true }); };
  const wrapped = session.wrapFetch(original, () => true);
  localStorage.setItem('kv_csrf', 'csrf-abc');

  await wrapped(`${API_URL}/api/orders`, { method: 'POST', headers: { Authorization: 'Bearer cookie-session', 'Content-Type': 'application/json' }, body: '{}' });
  const h = new Headers(seen[0].init.headers);
  assert.equal(seen[0].init.credentials, 'include');
  assert.equal(h.get('x-auth-mode'), 'cookie');
  assert.equal(h.get('x-csrf-token'), 'csrf-abc');
  assert.equal(h.get('authorization'), null, 'the placeholder is never sent as a credential');
  assert.equal(h.get('content-type'), 'application/json');

  await wrapped(`${API_URL}/api/orders`, { method: 'GET' });
  assert.equal(new Headers(seen[1].init.headers).get('x-csrf-token'), null, 'reads need no CSRF token');
});

test('wrapper: other sites and token mode are untouched', async () => {
  const seen = [];
  const original = async (input, init) => { seen.push({ input, init }); return json(200, {}); };

  await session.wrapFetch(original, () => true)('https://example.com/x', { method: 'POST' });
  assert.equal(seen[0].init.credentials, undefined, 'credentials are never attached to third-party URLs');

  await session.wrapFetch(original, () => false)(`${API_URL}/api/orders`, { method: 'POST', headers: { Authorization: 'Bearer real.jwt' } });
  assert.equal(new Headers(seen[1].init.headers).get('authorization'), 'Bearer real.jwt', 'token mode is unchanged');
  assert.equal(seen[1].init.credentials, undefined);
});

test('wrapper: an expired session is renewed once, then the request is retried', async () => {
  localStorage.setItem('ardenby_token', 'cookie-session');
  const calls = [];
  let orderTries = 0;
  const original = async (input, init) => {
    const url = String(input);
    calls.push(url.replace(API_URL, ''));
    if (url.endsWith('/api/auth/refresh')) return json(200, { success: true, csrfToken: 'fresh-csrf' });
    orderTries += 1;
    return orderTries === 1 ? json(401, { code: 'TOKEN_EXPIRED' }) : json(200, { orders: [] });
  };
  const wrapped = session.wrapFetch(original, () => true);

  const response = await wrapped(`${API_URL}/api/orders/my`);
  assert.equal(response.status, 200);
  assert.deepEqual(calls, ['/api/orders/my', '/api/auth/refresh', '/api/orders/my']);
  assert.equal(localStorage.getItem('kv_csrf'), 'fresh-csrf');
});

test('wrapper: several requests expiring together trigger ONE refresh', async () => {
  localStorage.setItem('ardenby_token', 'cookie-session');
  let refreshes = 0;
  let expired = true;
  const original = async (input) => {
    const url = String(input);
    if (url.endsWith('/api/auth/refresh')) {
      refreshes += 1;
      await new Promise((r) => setTimeout(r, 20));
      expired = false;
      return json(200, { success: true });
    }
    return expired ? json(401, {}) : json(200, { ok: true });
  };
  const wrapped = session.wrapFetch(original, () => true);

  const results = await Promise.all([1, 2, 3, 4, 5].map((i) => wrapped(`${API_URL}/api/orders/${i}`)));
  assert.ok(results.every((r) => r.status === 200));
  assert.equal(refreshes, 1);
});

test('wrapper: a failed refresh returns the 401 (the caller signs the user out); no retry loop', async () => {
  localStorage.setItem('ardenby_token', 'cookie-session');
  let tries = 0;
  const original = async (input) => {
    tries += 1;
    return json(401, { code: String(input).endsWith('/refresh') ? 'REFRESH_REUSED' : 'TOKEN_EXPIRED' });
  };
  const wrapped = session.wrapFetch(original, () => true);
  const response = await wrapped(`${API_URL}/api/orders/my`);
  assert.equal(response.status, 401);
  assert.equal(tries, 2, 'one try, one refresh, no endless retrying');
});

test('wrapper: signed-out visitors and auth endpoints never trigger a refresh', async () => {
  const urls = [];
  const original = async (input) => { urls.push(String(input)); return json(401, {}); };
  const wrapped = session.wrapFetch(original, () => true);

  await wrapped(`${API_URL}/api/orders/my`); // nobody signed in
  localStorage.setItem('ardenby_token', 'cookie-session');
  await wrapped(`${API_URL}/api/auth/verify-otp`, { method: 'POST' });
  await wrapped(`${API_URL}/api/auth`, { method: 'POST' });
  assert.ok(!urls.some((u) => u.endsWith('/refresh')));
});

test('wrapper: a refresh that loses a two-tab race waits and then succeeds', async () => {
  localStorage.setItem('ardenby_token', 'cookie-session');
  let refreshCalls = 0;
  let orderTries = 0;
  const original = async (input) => {
    const url = String(input);
    if (url.endsWith('/api/auth/refresh')) {
      refreshCalls += 1;
      return refreshCalls === 1 ? json(409, { code: 'REFRESH_RACE' }) : json(200, { success: true });
    }
    orderTries += 1;
    return orderTries === 1 ? json(401, {}) : json(200, { ok: true });
  };
  const response = await session.wrapFetch(original, () => true)(`${API_URL}/api/orders/my`);
  assert.equal(response.status, 200);
  assert.equal(refreshCalls, 2);
});
