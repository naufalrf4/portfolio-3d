import { site } from '../shared/catalog.js';
import { avatarURL } from '../features/guestbook/contract.js';
import { error, json, redirect, upstream } from './proxy.js';

const flowCookie = '__Host-nau-gb-flow';
const sessionCookie = '__Host-nau-gb-session';
const proof = /^[a-zA-Z0-9_-]{43}$/;
const ticket = /^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+$/;
const landing = site + '/guestbook';
const failed = site + '/auth/error';

function getCookie(request, name) {
  const entries = (request.headers.get('cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(name + '='));
  return entries.length === 1 ? entries[0].slice(name.length + 1) : '';
}
function setCookie(response, name, value = '', age = 0) {
  response.headers.append(
    'Set-Cookie',
    name + '=' + value + '; Path=/; Max-Age=' + age + '; Secure; HttpOnly; SameSite=Lax'
  );
  return response;
}
function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}
const nonce = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
export function guestbookTicket(request) {
  const token = getCookie(request, sessionCookie);
  return token.length <= 3500 && ticket.test(token) ? token : '';
}

export async function startGuestbook(request, settings) {
  if (
    !settings.live ||
    !settings.siteKey ||
    request.headers.get('Sec-Fetch-Site') !== 'same-origin'
  )
    return error(403, 'Open the guestbook to sign in.');
  const state = nonce();
  const verifier = nonce();
  const challenge = base64url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
  );
  const signIn = new URL('/public-auth/signin', settings.admin);
  const query = new URLSearchParams({
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  signIn.searchParams.set('callbackUrl', '/api/v1/public/auth/3d?' + query);
  return setCookie(redirect(signIn.href), flowCookie, state + '.' + verifier, 600);
}

export async function finishGuestbook(request, url, settings) {
  // Never process legacy credentials, even on an old link to a preview.
  const params = url.searchParams;
  if (
    !settings.live ||
    !settings.siteKey ||
    [...params.keys()].some((key) => /^guestbook_/i.test(key))
  )
    return redirect(url.origin + '/guestbook');
  const code = params.get('code');
  const state = params.get('state');
  const [expected, verifier, ...extra] = getCookie(request, flowCookie).split('.');
  if (
    params.size !== 2 ||
    !proof.test(code) ||
    !proof.test(state) ||
    extra.length ||
    state !== expected ||
    !proof.test(verifier)
  )
    return redirect(failed);
  const end = (url) => setCookie(redirect(url), flowCookie);
  try {
    const { status, payload } = await upstream(request, settings.admin, 'auth/3d', '/guestbook', {
      code,
      verifier,
      state,
    });
    const grant = payload.data;
    const age = grant?.expiresAt - Math.floor(Date.now() / 1000);
    if (
      status !== 200 ||
      payload.success !== true ||
      typeof grant?.token !== 'string' ||
      grant.token.length > 3500 ||
      !ticket.test(grant.token) ||
      !Number.isInteger(grant.expiresAt) ||
      !(age > 0)
    )
      return end(failed);
    return setCookie(end(landing), sessionCookie, grant.token, Math.min(604800, age));
  } catch {
    return end(failed);
  }
}

// Admin verifies the signature and resolves the subject before returning a profile.
// Only public display fields are ever included in the browser's response.
export async function visitor(request, settings) {
  const guestbookToken = guestbookTicket(request);
  if (!settings.live || !settings.siteKey || !guestbookToken) return json({ signed: false });
  const { status, payload } = await upstream(request, settings.admin, 'auth/sync', '/guestbook', {
    guestbookToken,
  });
  if (status === 401) return setCookie(json({ signed: false }), sessionCookie);
  if (status !== 200 || payload.success !== true || !payload.data?.id)
    return error(status === 429 ? 429 : 503, 'Could not check your guestbook session.');
  return json({
    signed: true,
    name: typeof payload.data.name === 'string' ? payload.data.name.slice(0, 120) : '',
    image: avatarURL(payload.data.image) || null,
  });
}
export function signOutGuestbook(request, settings) {
  if (!settings.live || request.headers.get('origin') !== site)
    return error(403, 'Sign-out unavailable.');
  const response = setCookie(json({ signed: false }), sessionCookie);
  return setCookie(response, flowCookie);
}
export function postedNote(payload, status) {
  if (status === 200 && payload.success === true) return json({ success: true });
  if (status === 401) return setCookie(error(401, 'Sign in again to post.'), sessionCookie);
  if (status === 429) return error(429, 'Please wait before posting again.');
  if (status === 400 || status === 403) return error(400, 'Verification failed.');
  return error(503, 'Could not post your note.');
}
