import { catalog, site } from '../shared/catalog.js';
import { escape } from '../features/portfolio/reader-elements.js';
import { publications, publicationList } from '../features/portfolio/editorial.js';
import { config, upstream } from './proxy.js';

// Use the same bounded archive as the interactive reader. An intentionally
// empty CMS response wins over the offline fallback.
export const articleRoute = 'blogs?limit=50';
export async function liveArticles(request, url, env) {
  const { admin } = config(url, env);
  if (!admin) return;
  try {
    const { status, payload } = await upstream(request, admin, articleRoute, '/publications');
    if (status === 200 && payload?.success === true && Array.isArray(payload.data?.blogs))
      return publications(payload.data.blogs);
  } catch {
    // A transport failure leaves the reviewed static archive usable.
  }
}

export function archiveResponse(template, articles) {
  const headers = new Headers(template.headers);
  for (const key of ['content-length', 'etag', 'last-modified']) headers.delete(key);
  headers.set('Cache-Control', 'private, no-store');
  const initial = JSON.stringify({ blogs: articles }).replaceAll('<', '\\u003c');
  return new globalThis.HTMLRewriter()
    .on('#article-list', {
      element: (node) => node.setInnerContent(publicationList(articles), { html: true }),
    })
    .on('head', {
      element: (node) =>
        node.append('<script id="initial-blogs" type="application/json">' + initial + '</script>', {
          html: true,
        }),
    })
    .transform(new Response(template.body, { headers }));
}

export function rssResponse(articles, head = false) {
  const archive = catalog.get('/publications');
  const items = articles
    .map(
      ({ title, url, source, publishedAt }) => `
    <item>
      <title>${escape(title)}</title>
      <link>${escape(url)}</link>
      <guid isPermaLink="true">${escape(url)}</guid>
      <description>${escape(source)}</description>${publishedAt ? `<pubDate>${new Date(publishedAt).toUTCString()}</pubDate>` : ''}
    </item>`
    )
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>nauatdev · Field notes</title>
    <link>${escape(site + archive.path)}</link>
    <description>${escape(archive.description)}</description>
    <atom:link href="${escape(site)}/rss.xml" rel="self" type="application/rss+xml"/>${items}
  </channel>
</rss>
`;
  return new Response(head ? null : xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
