import { catalog, owner, site } from '../shared/catalog.js';

export const prerender = true;

export function GET() {
  const sections = new Map([
    ['Portfolio', []],
    ['Projects', []],
    ['Experiments', []],
    ['Field notes', []],
  ]);
  for (const { path, label, description, indexable } of catalog.values()) {
    if (!indexable) continue;
    const section = path.startsWith('/projects/')
      ? 'Projects'
      : path.startsWith('/playground/')
        ? 'Experiments'
        : path.startsWith('/publications/')
          ? 'Field notes'
          : 'Portfolio';
    sections.get(section).push(`- [${label}](${site}${path}) · ${description}`);
  }
  const directory = [...sections]
    .filter(([, rows]) => rows.length)
    .map(([title, rows]) => `## ${title}\n\n${rows.join('\n')}`)
    .join('\n\n');
  const text = `# ${owner} (nauatdev)

> I’m a product and creative engineer based in Indonesia. This is my personal portfolio. I build software, work with connected hardware and explore infrastructure, AI and creative coding.

The interactive studio and the pages below share the same work. Each listed page supports Markdown through \`Accept: text/markdown\`. The guestbook summary excludes visitor entries.

${directory}

## Other formats

- [RSS feed](${site}/rss.xml)
- [Sitemap](${site}/sitemap.xml)
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
