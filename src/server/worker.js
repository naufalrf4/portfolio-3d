import { isAbortError } from '../../packages/http/src/index.ts';
import { catalog, site, retiredRoutes } from '../shared/catalog.js';
import { api } from './api.js';
import { error, pickHeaders, redirect } from './proxy.js';
import { markdownResponse } from './markdown.js';
import { projectPath } from '../features/portfolio/project-reader.js';
import { resolveProject, projectResponse } from './projects.js';
import { liveArticles, rssResponse, archiveResponse } from './publications.js';

const aliases = new Map([
  ['/index.html', '/'],
  ['/ai-chatbot', '/chat'],
  ['/auth/signin', '/auth/sign-in'],
  ['/blogs', '/publications'],
  ...retiredRoutes,
]);

function securePage(asset, url, path, published = false) {
  const known = catalog.has(path) || projectPath.test(path);
  const status = path === '/404' || !known ? 404 : asset.status;
  const page = new Response(asset.body, { status, headers: asset.headers });
  if (url.origin !== site || status >= 400 || (!published && !catalog.get(path)?.indexable)) {
    page.headers.set('X-Robots-Tag', 'noindex');
  }
  const localSocket = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
    ? ' ws://127.0.0.1:* http://127.0.0.1:*'
    : '';
  page.headers.set('X-Content-Type-Options', 'nosniff');
  page.headers.set('Referrer-Policy', 'no-referrer');
  // Keep HTML on the first-party analytics path. Edge-injected scripts are
  // outside the app's CSP and cannot honor its callback and DNT exclusions.
  page.headers.append('Cache-Control', 'no-transform');
  page.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  page.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "base-uri 'none'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "script-src 'self' https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline'",
      'frame-src https://challenges.cloudflare.com',
      "img-src 'self' data: blob: https://assets.naufalrf.net https://lh3.googleusercontent.com",
      "connect-src 'self' https://assets.naufalrf.net https://lh3.googleusercontent.com https://challenges.cloudflare.com https://admin.naufalrf.net/presence/health wss://admin.naufalrf.net" +
        localSocket,
    ].join('; ')
  );
  page.headers.append('Vary', 'Accept');
  return page;
}

async function serve(request, url, env) {
  if ([...url.searchParams.keys()].some((key) => /^guestbook_/i.test(key))) {
    url.search = '';
    url.hash = '';
    return redirect(url.href);
  }
  if (!['GET', 'HEAD'].includes(request.method)) return error(405, 'Method not allowed.');
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (/^\/(?:_worker\.js|edge(?:\/|$)|wrangler\.|package\.json|\.env|.*\.mjs$)/i.test(path))
    return error(404, 'Resource not found.');
  if (aliases.has(path)) return redirect(url.origin + aliases.get(path));
  const project = projectPath.test(path);
  const articles =
    path === '/publications' || path === '/rss.xml'
      ? await liveArticles(request, url, env)
      : undefined;
  if (articles && path === '/rss.xml') return rssResponse(articles, request.method === 'HEAD');
  if (!project) {
    const text = markdownResponse(request, path, undefined, articles);
    if (text) return text;
  }
  const headers = pickHeaders(request, [
    'accept',
    'accept-encoding',
    'if-none-match',
    'if-modified-since',
    'range',
    'if-range',
  ]);
  // Resolve Astro directory indexes internally. Navigation and form URLs stay canonical.
  if (catalog.has(path) && path !== '/' && path !== '/404') url.pathname = path + '/';
  url.search = '';
  const file = (target) =>
    env.ASSETS.fetch(new Request(target, { method: request.method, headers }));
  let asset = await file(url);
  if (articles && request.method === 'GET' && asset.status === 200) {
    asset = archiveResponse(asset, articles);
  }
  const location = asset.headers.get('location');
  if (location && new URL(location, url).origin !== url.origin)
    return error(502, 'Invalid asset redirect.');
  if (project && (catalog.has(path) || asset.status === 404)) {
    const resolved = await resolveProject(request, url, env, path);
    if (resolved?.missing) {
      return securePage(await file(new URL('/404', url)), url, '/404');
    }
    const text = markdownResponse(request, path, resolved?.entry);
    if (text) return text;
    if (resolved?.entry) {
      if (asset.status !== 200) asset = await file(new URL('/projects/', url));
      if (asset.status === 200)
        return securePage(projectResponse(request, asset, resolved), url, path, true);
    }
  }
  if (path === '/rss.xml' && asset.ok) {
    const feed = new Response(asset.body, { status: asset.status, headers: asset.headers });
    feed.headers.set('Content-Type', 'application/rss+xml; charset=utf-8');
    return feed;
  }
  if (asset.headers.get('content-type')?.startsWith('text/html'))
    return securePage(asset, url, path);
  return asset;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api' || url.pathname.startsWith('/api/'))
        return await api(request, url, env);
      return await serve(request, url, env);
    } catch (cause) {
      return isAbortError(cause)
        ? error(504, 'The request timed out.')
        : error(502, 'Portfolio data is unavailable.');
    }
  },
};
