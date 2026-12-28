import { isSuccessEnvelope } from '../../packages/http/src/index.ts';
import { site as SITE } from '../shared/catalog.js';
import { ADMIN, redirect, upstream } from './proxy.js';

const STATE = '__Host-nau-state',
  SESSION = '__Host-nau-session';
const TTL = 30 * 60;
const encoder = new TextEncoder();
const callbackKeys = new Set([
  'state',
  'guestbook_sync',
  'guestbook_token',
  'guestbook_email',
  'guestbook_image',
  'guestbook_name',
]);

function cookie(request, name) {
  const prefix = name + '=';
  const matches = request.headers
    .get('cookie')
    ?.split(/;\s*/)
    .filter((part) => part.startsWith(prefix));
  return matches?.length === 1 ? matches[0].slice(prefix.length) : '';
}
function setCookie(response, name, value = '', ttl = 0) {
  response.headers.append(
    'Set-Cookie',
    name + '=' + value + '; Max-Age=' + ttl + '; Path=/; HttpOnly; Secure; SameSite=Lax'
  );
  return response;
}

// The Admin bearer contains profile claims. Keep only an authenticated,
// expiring ciphertext in the browser, using a dedicated Worker secret.
async function sessionKey(secret) {
  const raw = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
const cipher = (iv) => ({
  name: 'AES-GCM',
  iv,
  additionalData: encoder.encode(SITE + '/' + SESSION),
});
const base64 = (bytes) => btoa(String.fromCharCode(...bytes));
async function seal(token, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const payload = encoder.encode(JSON.stringify({ token, until: Date.now() + TTL * 1000 }));
  const sealed = await crypto.subtle.encrypt(cipher(iv), await sessionKey(key), payload);
  return base64(iv) + '.' + base64(new Uint8Array(sealed));
}
export async function sessionToken(request, settings) {
  const value = cookie(request, SESSION);
  if (
    !settings.guestbookReady ||
    value.length > 3900 ||
    !/^[a-z0-9+/]{16}\.[a-z0-9+/]+={0,2}$/i.test(value)
  )
    return '';
  try {
    const [iv, data] = value
      .split('.')
      .map((part) => Uint8Array.from(atob(part), (ch) => ch.charCodeAt(0)));
    const clear = await crypto.subtle.decrypt(cipher(iv), await sessionKey(settings.key), data);
    const { until, token } = JSON.parse(new TextDecoder().decode(clear));
    return until > Date.now() ? token : '';
  } catch {
    return '';
  }
}

export function beginAuth() {
  const nonce = crypto.randomUUID();
  const callback = SITE + '/api/auth/callback?state=' + nonce;
  const signin = new URL('/public-auth/signin', ADMIN);
  signin.searchParams.set(
    'callbackUrl',
    '/api/v1/public/auth/complete?returnTo=' + encodeURIComponent(callback)
  );
  return setCookie(redirect(signin.href), STATE, nonce, 600);
}
export async function finishAuth(request, query, settings) {
  const fail = () => setCookie(redirect(SITE + '/auth/error'), STATE);
  const nonce = cookie(request, STATE);
  const token = query.get('guestbook_token');
  if (
    !settings.guestbookReady ||
    request.method !== 'GET' ||
    !/^[0-9a-f-]{36}$/i.test(nonce) ||
    query.get('state') !== nonce ||
    query.get('guestbook_sync') !== '1' ||
    !token ||
    token.length > 4096 ||
    [...query.keys()].some((name) => !callbackKeys.has(name) || query.getAll(name).length !== 1)
  )
    return fail();
  try {
    // The same authority that signed this token resolves its user. Ignore
    // callback identity fields and never persist the sync response.
    const { payload, status } = await upstream(
      request,
      settings.admin,
      'auth/sync',
      '/auth/sign-in',
      { guestbookToken: token }
    );
    if (status !== 200 || !isSuccessEnvelope(payload) || !payload.data?.id) return fail();
    const sealed = await seal(token, settings.key);
    if (sealed.length > 3900) return fail();
    const response = setCookie(redirect(SITE + '/guestbook'), STATE);
    return setCookie(response, SESSION, sealed, TTL);
  } catch {
    return fail();
  }
}

export function clearSession(response) {
  return setCookie(setCookie(response, SESSION), STATE);
}
