import { analyticsEvent } from '../shared/metrics.js';
import {
  messageForm,
  prepareMessage,
  messageResult,
  publicLinks,
  publicSocialLinks,
} from '../features/social/edge.js';
import { readerReply } from '../features/assistant/guestbook.js';
import { publicGuestbook } from '../features/guestbook/contract.js';
import { site as SITE } from '../shared/catalog.js';
import { config, json, error, clientAddress, redirect, upstream } from './proxy.js';
import { applyRateLimitHeaders, getRateLimitState } from './rate-limit.ts';

const readRoutes = new Set([
  'about',
  'projects',
  'blogs',
  'achievements',
  'guestbook',
  'links',
  'bookings/available',
]);
const forms = new Map([
  ['messages', messageForm],
  ['analytics', { required: ['page', 'action'], limit: 60 }],
  [
    'contact',
    {
      source: '/contact',
      required: ['name', 'email', 'message', 'turnstileToken'],
      optional: ['subject'],
    },
  ],
  [
    'bookings',
    {
      source: '/contact/meeting',
      required: ['slotId', 'name', 'email', 'turnstileToken'],
      optional: ['phone', 'notes'],
    },
  ],
  ['rag/chat', { source: '/chat', required: ['message'], optional: ['sessionId'], limit: 12 }],
  [
    'rag/chat/confirm',
    { source: '/chat', required: ['actionId', 'sessionId', 'confirm'], limit: 6 },
  ],
]);
async function readJson(request, max) {
  if (Number(request.headers.get('content-length')) > max) throw new RangeError();
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError();
  const buffer = new Uint8Array(max);
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > max) {
      await reader.cancel();
      throw new RangeError();
    }
    buffer.set(value, size);
    size += value.length;
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size)));
}
function validFields(data, form) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const keys = [...form.required, ...(form.optional || []), 'timezone'];
  if (!form.required.every((key) => Object.hasOwn(data, key))) return false;
  for (const [name, value] of Object.entries(data)) {
    if (!keys.includes(name)) return false;
    if (name === 'confirm') {
      if (typeof value !== 'boolean') return false;
    } else if (typeof value !== 'string' || (form.required.includes(name) && !value.trim()))
      return false;
  }
  if (data.timezone !== undefined) {
    if (data.timezone.length > 100 || !/^[a-z0-9_+/-]+$/i.test(data.timezone)) return false;
    try {
      new Intl.DateTimeFormat('en', { timeZone: data.timezone });
    } catch {
      return false;
    }
  }
  return true;
}
async function submit(request, route, form, settings) {
  let body;
  try {
    body = await readJson(request, form.limit ? 16384 : 32768);
  } catch (cause) {
    return cause instanceof RangeError
      ? error(413, 'Body too large.')
      : error(400, 'Invalid JSON.');
  }
  if (!validFields(body, form)) return error(400, 'Unexpected or missing fields.');
  if (route === 'messages' && !prepareMessage(body)) return error(400, 'Invalid message.');
  if ((!form.limit || route === 'messages') && !settings.siteKey)
    return error(503, 'Verification is unavailable.');
  const zone = body.timezone;
  if (form.limit) delete body.timezone;
  if (route === 'analytics') {
    body = analyticsEvent(body.page, body.action);
    if (!body) return error(400, 'Unsupported event.');
  }
  const { payload, status } = await upstream(
    request,
    settings.admin,
    route,
    route === 'analytics' ? body.page : form.source,
    body,
    zone
  );
  if (route === 'analytics')
    return status === 200 && payload.success === true
      ? json({ success: true })
      : error(502, 'Event not recorded.');
  if (route === 'messages') return messageResult(payload, status, json, error);
  if (route === 'rag/chat' && status === 200) return json(readerReply(payload));
  return json(payload, status);
}
async function post(request, route, form, settings) {
  if (!settings.live || request.headers.get('Origin') !== SITE)
    return error(403, 'Writes are disabled for this origin.');
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  )
    return error(415, 'Send JSON.');
  const limit =
    form.limit &&
    getRateLimitState('3d:' + route + ':' + (clientAddress(request) || 'unknown'), {
      maxRequests: form.limit,
      windowMs: 60000,
    });
  const response =
    limit && !limit.allowed
      ? json(
          {
            success: false,
            error: { code: 'RATE_LIMITED', message: 'Please try again in a minute.' },
          },
          429
        )
      : await submit(request, route, form, settings);
  if (limit) applyRateLimitHeaders(response.headers, limit);
  return response;
}
export async function api(request, url, env) {
  const route = url.pathname.slice(5);
  const query = url.searchParams;
  const settings = config(url, env);
  if (route === 'guestbook' && request.method !== 'GET') {
    const response = error(405, 'The guestbook is read-only.');
    response.headers.set('Allow', 'GET');
    return response;
  }
  if (route === 'auth/callback' && request.method === 'GET')
    return redirect(url.origin + '/guestbook');
  const availability = route === 'bookings/available';
  if (url.search && !(availability && url.search === '?days=21'))
    return error(400, 'Unexpected query.');
  if (request.method === 'GET') {
    const { live, admin, siteKey, socket } = settings;
    if (route === 'session')
      return json({
        live,
        reads: !!admin,
        siteKey,
        socket,
        // Older clients check these flags before offering sign-in.
        guestbookReady: false,
        signed: false,
      });
    if (route === 'auth/guestbook-start') return redirect(url.origin + '/guestbook');
    if (readRoutes.has(route) || /^projects\/[a-z0-9][a-z0-9_-]{0,159}$/i.test(route)) {
      if (!admin) return error(503, 'Portfolio data is offline.');
      const { payload, status } = await upstream(
        request,
        admin,
        route + (availability ? '?days=21' : ''),
        '/' + route
      );
      if (route === 'about' && Array.isArray(payload.data?.socialLinks))
        payload.data.socialLinks = publicSocialLinks(payload.data.socialLinks);
      if (route === 'links') return publicLinks(payload, status, json, error);
      if (route === 'guestbook') return publicGuestbook(payload, status, json, error);
      return json(payload, status);
    }
  }
  if (request.method === 'POST' && forms.has(route))
    return post(request, route, forms.get(route), settings);
  return error(404, 'Unknown API route.');
}
