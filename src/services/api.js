// Browser-only transport. Server URLs and secrets never cross this boundary.
import { games } from '../../packages/contracts/src/arcade.ts';

const preview = {
  guestbookReady: false,
  live: false,
  reads: false,
  siteKey: '',
  socket: '',
};
const reads = new Set([
  ...Object.keys(games).map((game) => '/games/' + game),
  '/projects',
  '/about',
  '/guestbook',
  '/guestbook/session',
  '/links',
  '/blogs',
  '/achievements',
  '/bookings/available',
  '/bookings/available?days=21',
]);
const writes = new Set([
  '/games/start',
  '/games/turn',
  '/guestbook',
  '/auth/guestbook-logout',
  '/contact',
  '/messages',
  '/analytics',
  '/bookings',
  '/rag/chat',
  '/rag/chat/confirm',
]);
const actions = new Set(['arcade', 'contact', 'booking', 'ngl-message', 'guestbook']);
const errors = {
  400: 'Check the information you entered and try again.',
  401: 'This request is not authorized.',
  403: 'This action is unavailable in preview.',
  404: 'This item was not found.',
  409: 'That time is no longer available. Choose another slot.',
  413: 'Shorten your message and try again.',
  429: 'Too many requests. Please try again in a minute.',
  503: 'This feature is unavailable right now.',
  504: 'The request timed out. Please try again.',
};
class PortfolioError extends Error {}
function failure(status, code = 'REQUEST_FAILED') {
  // No server text, submitted values or raw URLs are copied into UI errors.
  return Object.assign(
    new PortfolioError(errors[status] || 'Could not reach the portfolio. Please try again.'),
    { status, code }
  );
}
const abort = () => new DOMException('Request cancelled.', 'AbortError');
let current;

// Waiting for a shared load is cancellable without aborting another reader.
function waitFor(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abort());
  return new Promise((resolve, reject) => {
    const cancel = () => reject(abort());
    signal.addEventListener('abort', cancel, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel));
  });
}
async function request(path, body, signal) {
  if (signal?.aborted) throw abort();
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const delay = path.startsWith('/rag/') ? 75000 : body || path.startsWith('/cv?') ? 18000 : 5000;
  const timer = setTimeout(cancel, delay);
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const response = await fetch('/api' + path, {
      method: body ? 'POST' : 'GET',
      mode: 'same-origin',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (signal?.aborted) throw abort();
    if (controller.signal.aborted) throw failure(504);
    if (!response.ok || (payload?.success === false && payload.error)) {
      const code = payload?.error?.code;
      throw failure(
        response.status,
        typeof code === 'string' && /^[A-Z][A-Z0-9_]{0,60}$/.test(code) ? code : undefined
      );
    }
    if (!payload || typeof payload !== 'object' || (Array.isArray(payload) && path !== '/links'))
      throw failure(502);
    return payload.success === true && Object.hasOwn(payload, 'data') ? payload.data : payload;
  } catch (error) {
    if (signal?.aborted) throw abort();
    if (controller.signal.aborted) throw failure(504);
    if (error instanceof PortfolioError) throw error;
    throw failure(0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
export async function session() {
  if (!['http:', 'https:'].includes(globalThis.location?.protocol)) return { ...preview };
  current ??= request('/session')
    .then((data) => {
      const production = location.origin === 'https://3d.naufalrf.net';
      if (production && data.reads !== true) return { ...preview, unavailable: true };
      const live = data.live === true && production;
      const siteKey = typeof data.siteKey === 'string' ? data.siteKey : '';
      return {
        live,
        guestbookReady: live && !!siteKey && data.guestbookReady === true,
        siteKey,
        reads: data.reads === true,
        socket: typeof data.socket === 'string' ? data.socket : '',
      };
    })
    .catch(() =>
      location.origin === 'https://3d.naufalrf.net'
        ? { ...preview, unavailable: true }
        : { ...preview }
    );
  return current;
}
export async function read(path, signal) {
  if (
    typeof path !== 'string' ||
    (!reads.has(path) &&
      !/^\/cv\?page=(?:[1-9]|1[0-2])$/.test(path) &&
      !/^\/projects\/[a-z0-9][a-z0-9_-]{0,159}$/i.test(path))
  )
    throw failure(404);
  if (signal?.aborted) throw abort();
  if (!(await waitFor(session(), signal)).reads) throw failure(503);
  if (path.startsWith('/projects/') || path === '/blogs') {
    // Use the verified initial response once. Every return visit checks publication again.
    const bootstrap = globalThis.document?.getElementById?.(
      path === '/blogs' ? 'initial-blogs' : 'initial-project'
    );
    if (bootstrap) {
      bootstrap.remove();
      try {
        const data = JSON.parse(bootstrap.textContent);
        if (path === '/blogs' ? Array.isArray(data.blogs) : '/projects/' + data.slug === path)
          return data;
      } catch {
        /* Recover from an incomplete document through the API. */
      }
    }
  }
  return request(path, undefined, signal);
}
export async function send(path, payload, signal) {
  if (!writes.has(path)) throw failure(404);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw failure(400);
  if (signal?.aborted) throw abort();
  const config = await waitFor(session(), signal);
  if (!config.live || (path === '/guestbook' && !config.guestbookReady)) throw failure(403);
  const body = { ...payload, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  return request(path, body, signal);
}

let loading;
function turnstile() {
  if (globalThis.turnstile?.render) return Promise.resolve(globalThis.turnstile);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    function finish() {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      if (globalThis.turnstile?.render) resolve(globalThis.turnstile);
      else {
        script.remove();
        reject(failure(503, 'VERIFICATION_UNAVAILABLE'));
      }
    }
    const timer = setTimeout(finish, 15000);
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.referrerPolicy = 'no-referrer';
    script.async = true;
    script.onload = script.onerror = finish;
    document.head.appendChild(script);
  }).finally(() => {
    loading = undefined;
  });
  return loading;
}
const mounted = new WeakSet();
// The empty widget is hidden. Measure its form before Turnstile inserts
// a frame with a 300 px minimum width.
function challengeSize(element) {
  const form = element.parentElement;
  if (!form) return 'compact';
  const { paddingLeft, paddingRight } = getComputedStyle(form);
  const width = form.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
  // Keep a pending challenge usable when a small phone rotates.
  const shortSide = Math.min(globalThis.innerWidth, globalThis.innerHeight);
  return width < 300 || shortSide < 360 ? 'compact' : 'flexible';
}

// Resolve one fresh token per submission and always dispose the widget.
export async function challenge(element, action, signal) {
  if (signal?.aborted) throw abort();
  if (!element || typeof element !== 'object' || !actions.has(action)) throw failure(400);
  const config = await waitFor(session(), signal);
  if (signal?.aborted) throw abort();
  if (!config.live || !config.siteKey || (action === 'guestbook' && !config.guestbookReady))
    throw failure(503, 'VERIFICATION_UNAVAILABLE');
  if (mounted.has(element)) throw failure(400, 'VERIFICATION_PENDING');
  mounted.add(element);
  let api, id, timer;
  try {
    api = await waitFor(turnstile(), signal);
    if (signal?.aborted) throw abort();
    const token = new Promise((resolve, reject) => {
      const fail = () => {
        reject(failure(503, 'VERIFICATION_FAILED'));
        return true;
      };
      timer = setTimeout(fail, 120000);
      id = api.render(element, {
        action,
        sitekey: config.siteKey,
        theme: 'dark',
        size: challengeSize(element),
        retry: 'never',
        'response-field': false,
        callback: (value) => (typeof value === 'string' && value.trim() ? resolve(value) : fail()),
        'error-callback': fail,
        'expired-callback': fail,
        'timeout-callback': fail,
        'unsupported-callback': fail,
      });
    });
    return await waitFor(token, signal);
  } catch {
    if (signal?.aborted) throw abort();
    throw failure(503, 'VERIFICATION_FAILED');
  } finally {
    clearTimeout(timer);
    mounted.delete(element);
    if (id != null) api.remove(id);
  }
}
