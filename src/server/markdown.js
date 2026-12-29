import { catalog, metadata, owner, site } from '../shared/catalog.js';
import { work } from '../features/portfolio/projects.js';
import { snapshot } from '../features/portfolio/portfolio-snapshot.js';
import { publications } from '../features/portfolio/editorial.js';

// Feed and Markdown both present the local field notes and the reviewed
// publication links. Nothing in this module reads a session or requests data.
export const publishedArticles = [
  ...[...catalog.values()]
    .filter((entry) => entry.indexable && entry.path.startsWith('/publications/'))
    .map((entry) => ({
      title: entry.label,
      url: site + entry.path,
      description: entry.description,
    })),
  ...publications(snapshot.blogs.blogs).map(({ title, url, source }) => ({
    title,
    url: url.split(/[?#]/, 1)[0],
    description: source,
  })),
];

// Ignore quoted media parameters before splitting. Only an explicit Markdown
// range selects it. A wildcard still sets the quality of an unspecified HTML
// range. An explicit q=0 is a refusal, even with a later positive wildcard.
function prefersMarkdown(accept) {
  if (!accept) return false;
  const weights = new Map();
  for (const value of accept
    .toLowerCase()
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .split(',')) {
    const [type, ...parameters] = value.split(';').map((part) => part.trim());
    const quality = parameters.filter((part) => /^q(?:\s*=|$)/.test(part));
    const match = quality[0]?.match(/^q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?|\.\d{1,3})$/);
    if (quality.length > 1 || (quality.length && !match)) continue;
    const q = match ? Number(match[1]) : 1;
    weights.set(type, Math.max(weights.get(type) ?? 0, q));
  }
  const markdown = weights.get('text/markdown') ?? weights.get('text/x-markdown') ?? 0;
  const html = weights.get('text/html') ?? weights.get('text/*') ?? weights.get('*/*') ?? 0;
  return markdown > 0 && markdown >= html;
}

const link = (path) => `[${catalog.get(path).label}](${site}${path})`;
const bulletList = (rows) => rows.map((row) => '- ' + row).join('\n');
const related = (paths) =>
  bulletList(paths.filter((path) => catalog.get(path)?.indexable).map(link));
function experience(type) {
  return bulletList(
    snapshot.about.experience
      .filter((entry) => entry.type === type)
      .map((entry) => entry.title + ' · ' + entry.organization)
  );
}
function awards() {
  return bulletList(
    snapshot.achievements.achievements.map((entry) =>
      [entry.name, entry.location, entry.monthYear].join(' · ')
    )
  );
}
function content({ path }) {
  switch (path) {
    case '/':
    case '/overview':
      return [
        'Product Engineer / Creative Engineer · Indonesia',
        '## Explore the portfolio',
        related([
          '/projects',
          '/playground',
          '/about',
          '/achievements',
          '/services',
          '/publications',
          '/cv',
          '/contact',
        ]),
      ];
    case '/projects':
      return [
        '## Project archive',
        bulletList(work.map(([slug, , , summary]) => link('/projects/' + slug) + ' · ' + summary)),
        '## Achievements',
        awards(),
      ];
    case '/achievements':
      return [awards(), related(['/about', '/projects'])];
    case '/about':
      return [
        'Product Engineer / Creative Engineer · Indonesia',
        '## Experience',
        experience('Work'),
        '## Education',
        experience('Education'),
        related(['/achievements', '/projects', '/cv', '/contact']),
      ];
    case '/services':
      return [
        '## Examples',
        related([
          '/projects/digistar-club',
          '/projects/photobon-id-hardware-device',
          '/projects/monevhub',
          '/contact',
        ]),
      ];
    case '/publications':
      return [
        bulletList(
          publishedArticles.map(
            (article) => `[${article.title}](${article.url}) · ${article.description}`
          )
        ),
      ];
    case '/publications/ink-knot':
      return [
        'Follow a loop through space with the tip of a pencil. Now replace that point with a ring. Each time you move forward, connect the new ring to the last one with triangles.',
        '## Why leave the edges visible?',
        'The edges show where the surface turns. In the playground, each ring has eight sides. Flat shading lets you see those eight planes turn as you drag the knot.',
        related(['/playground/knot', '/publications']),
      ];
    case '/playground':
      return [
        related([...catalog.keys()].filter((path) => path.startsWith('/playground/'))),
        related(['/publications']),
      ];
    case '/contact':
      return [related(['/contact/meeting', '/links', '/guestbook'])];
    case '/contact/meeting':
      return ['Appointments use Jakarta time (UTC+7).', related(['/contact'])];
    case '/links':
      return [related(['/contact', '/cv', '/projects'])];
    case '/guestbook':
      return [
        'Visitor entries are available only in the interactive guestbook.',
        related(['/contact']),
      ];
    default:
      if (path.startsWith('/projects/')) {
        const record = work.find(([slug]) => '/projects/' + slug === path);
        return [record?.[2], record?.[4], related(['/projects'])];
      }
      if (path.startsWith('/playground/')) return [related(['/playground', '/publications'])];
      return [];
  }
}

/** The Worker keeps HTML as the default and adds Vary: Accept to that response. */
export function markdownResponse(request, path, project) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  if (typeof path !== 'string') return null;
  const entry = project
    ? metadata(path, project)
    : catalog.get(path.length > 1 ? path.replace(/\/$/, '') : path);
  if (!entry?.indexable || !prefersMarkdown(request.headers.get('Accept'))) return null;
  const canonical = site + entry.path;
  const body =
    request.method === 'HEAD'
      ? null
      : [
          '# ' + (entry.path === '/' ? owner + ' (nauatdev)' : entry.label),
          entry.description,
          ...(project ? [project.sub, related(['/projects'])] : content(entry)),
          `[Read on nauatdev](${canonical})`,
        ]
          .filter(Boolean)
          .join('\n\n') + '\n';
  return new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      Vary: 'Accept',
      Link: `<${canonical}>; rel="canonical"`,
    },
  });
}
