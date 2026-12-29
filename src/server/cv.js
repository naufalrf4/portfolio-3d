import { isSuccessEnvelope } from '../../packages/http/src/index.ts';
import { error, upstream } from './proxy.js';

// Admin grants a short-lived GET for a private R2 object. Only the bytes cross
// the Pages boundary, even for a PDF reader's subsequent range requests.
function resumeObject(value) {
  if (typeof value !== 'string' || value.length > 8192 || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hash) return;
  if (!/^[a-z0-9-]{3,63}\.[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(url.hostname)) return;
  if (!/^\/resumes\/[^/]+\.pdf$/i.test(url.pathname) || /%(2f|5c|00|2e)/i.test(url.pathname))
    return;
  if (!url.searchParams.get('X-Amz-Signature')) return;
  return url.href;
}

export async function cv(request, admin) {
  const unavailable = () => error(503, 'The CV is unavailable. Please try again later.');
  const { payload, status } = await upstream(request, admin, 'about', '/cv');
  const link =
    status === 200 && isSuccessEnvelope(payload) && resumeObject(payload.data?.resumeUrl);
  if (!link) return unavailable();
  const range = request.headers.get('range');
  const head = request.method === 'HEAD';
  const response = await fetch(link, {
    redirect: 'manual',
    headers:
      !head && range && /^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(range)
        ? { Range: range }
        : {},
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 416) {
    await response.body?.cancel();
    const result = error(416, 'Range not satisfiable.');
    const size = response.headers.get('content-range');
    if (/^bytes \*\/\d+$/.test(size)) result.headers.set('Content-Range', size);
    return result;
  }
  if (
    ![200, 206].includes(response.status) ||
    !/^application\/pdf(?:;|$)/i.test(response.headers.get('content-type') || '')
  ) {
    await response.body?.cancel();
    return unavailable();
  }
  const headers = new Headers();
  const size = response.headers.get('content-length');
  const bytes = response.headers.get('content-range');
  if (/^\d{1,12}$/.test(size)) headers.set('Content-Length', size);
  if (response.status === 206) {
    if (!/^bytes \d{1,12}-\d{1,12}\/\d{1,12}$/.test(bytes)) {
      await response.body?.cancel();
      return unavailable();
    }
    headers.set('Content-Range', bytes);
  }
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Type', 'application/pdf');
  headers.set('Content-Disposition', 'inline; filename="Naufal-Rizqullah-Firdaus.pdf"');
  headers.set('Cache-Control', 'private, no-store, no-transform');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Robots-Tag', 'noindex');
  if (head) await response.body?.cancel();
  return new Response(head ? null : response.body, { status: response.status, headers });
}
