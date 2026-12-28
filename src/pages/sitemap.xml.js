import { catalog, site } from '../shared/catalog.js';
import { escape } from '../features/portfolio/reader-elements.js';

export const prerender = true;

export function GET() {
  const pages = [...catalog.values()]
    .filter((entry) => entry.indexable)
    .map((entry) => `  <url><loc>${escape(site + entry.path)}</loc></url>`)
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
