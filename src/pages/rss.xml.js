import { catalog, site } from '../shared/catalog.js';
import { escape } from '../features/portfolio/reader-elements.js';
import { publishedArticles } from '../server/markdown.js';

export const prerender = true;

export function GET() {
  const archive = catalog.get('/publications');
  // No publication dates are available in the snapshot. Stable canonical
  // GUIDs keep previously read entries from resurfacing on every build.
  const items = publishedArticles
    .map(
      ({ title, url, description }) => `
    <item>
      <title>${escape(title)}</title>
      <link>${escape(url)}</link>
      <guid isPermaLink="true">${escape(url)}</guid>
      <description>${escape(description)}</description>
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
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
