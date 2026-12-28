import { site } from '../shared/catalog.js';

export const prerender = true;

export function GET() {
  const rules = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /auth/

Sitemap: ${site}/sitemap.xml
`;
  return new Response(rules, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
