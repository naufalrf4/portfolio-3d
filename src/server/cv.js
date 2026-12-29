import { error, json, upstream } from './proxy.js';

// Only a rendered page may leave this boundary. Never proxy a PDF, a signed
// link, or a client-supplied storage key, even for a direct /cv visit.
export async function cvPage(request, url, admin) {
  if (!admin) return error(503, 'The CV preview needs a connection.');
  if (!/^\?page=(?:[1-9]|1[0-2])$/.test(url.search)) return error(400, 'Invalid page.');
  if (request.headers.get('sec-fetch-mode') === 'navigate') return error(403, 'Use the CV reader.');
  const page = Number(url.searchParams.get('page'));
  const { status, payload } = await upstream(request, admin, 'cv?page=' + page, '/cv');
  const data = payload?.data;
  if (
    status !== 200 ||
    payload?.success !== true ||
    !data ||
    data.page !== page ||
    !Number.isInteger(data.total) ||
    data.total < page ||
    data.total > 12 ||
    typeof data.text !== 'string' ||
    data.text.length > 20000 ||
    /\.r2\.cloudflarestorage\.com|x-(?:amz|goog)-signature=/i.test(data.text) ||
    typeof data.image !== 'string' ||
    data.image.length < 64 ||
    data.image.length > 3000000 ||
    data.image.length % 4 ||
    !data.image.startsWith('iVBORw0KGgo') ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data.image)
  )
    return error(status === 404 ? 404 : 503, 'The CV preview is unavailable.');
  const response = json({ page, total: data.total, text: data.text, image: data.image });
  response.headers.set('X-Robots-Tag', 'noindex');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return response;
}
