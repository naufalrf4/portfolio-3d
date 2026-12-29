import { buildProxyHeaders, createAbortSignal } from '../../packages/http/src/index.ts';
import { site as SITE } from '../shared/catalog.js';
export const ADMIN = 'https://admin.naufalrf.net';
const SOCKET = 'wss://admin.naufalrf.net/presence/ws';
const flags = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};
export function json(data, status = 200) {
  return Response.json(data, { status, headers: flags });
}
export function error(status, message) {
  return json({ success: false, error: { message } }, status);
}
export function redirect(target) {
  return new Response(null, { status: 302, headers: { ...flags, Location: target } });
}
export function config(url, env) {
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  let admin = '',
    socket = '';
  try {
    const api = new URL(env.ADMIN_API_URL);
    const loopback =
      local &&
      ['http:', 'https:'].includes(api.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(api.hostname);
    if ((api.origin === ADMIN || loopback) && api.href === api.origin + '/') admin = api.origin;
  } catch {
    /* No Admin binding means offline mode. */
  }
  if (env.PUBLIC_CURSOR_WS_URL === SOCKET && url.origin === SITE && env.PUBLIC_SITE_URL === SITE)
    socket = SOCKET;
  else if (local && /^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/ws$/.test(env.PUBLIC_CURSOR_WS_URL)) {
    try {
      socket = new URL(env.PUBLIC_CURSOR_WS_URL).href;
    } catch {
      /* Invalid port. */
    }
  }
  const live =
    admin === ADMIN &&
    url.origin === SITE &&
    env.PUBLIC_SITE_URL === SITE &&
    env.ENABLE_WRITES === 'true';
  const siteKey =
    live && typeof env.PUBLIC_TURNSTILE_SITE_KEY === 'string'
      ? env.PUBLIC_TURNSTILE_SITE_KEY.trim()
      : '';
  return { admin, live, siteKey, socket };
}

// Only Pages supplies a trusted connecting IP. Never forward the inbound
// forwarding chain, cookies, service headers or a callback referrer.
export function clientAddress(request) {
  const ip = request.cf && request.headers.get('CF-Connecting-IP');
  return ip && /^[a-f0-9:.]{2,45}$/i.test(ip) ? ip : '';
}
export function pickHeaders(request, names) {
  const headers = new Headers();
  for (const name of names) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}
export async function upstream(request, admin, path, source, body, zone) {
  const timeout = path.startsWith('rag/') ? 75000 : body || path.startsWith('cv?') ? 15000 : 5000;
  const { signal, cleanup } = createAbortSignal(timeout);
  try {
    const safe = pickHeaders(request, ['user-agent', 'accept-language']);
    const headers = buildProxyHeaders('3d-astro', source, safe, zone, clientAddress(request));
    const response = await fetch(admin + '/api/v1/public/' + path, {
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      signal,
      redirect: 'manual',
      headers,
    });
    if (response.status >= 300 && response.status < 400) throw new Error('Unexpected redirect');
    const payload = await response.json();
    if (!payload || typeof payload !== 'object' || Array.isArray(payload))
      throw new Error('Expected JSON object');
    return { payload, status: response.status };
  } finally {
    cleanup();
  }
}

export function getCookie(request, name) {
  const entries = (request.headers.get('cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(name + '='));
  return entries.length === 1 ? entries[0].slice(name.length + 1) : '';
}
export function setCookie(response, name, value = '', age = 0) {
  response.headers.append(
    'Set-Cookie',
    name + '=' + value + '; Path=/; Max-Age=' + age + '; Secure; HttpOnly; SameSite=Lax'
  );
  return response;
}
