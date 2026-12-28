import { isSuccessEnvelope } from '../../packages/http/src/index.ts';
import { metadata, structuredData } from '../shared/catalog.js';
import { projectEntry } from '../features/portfolio/project-reader.js';
import { escape, list, string, publicImage } from '../features/portfolio/reader-elements.js';
import { config, upstream } from './proxy.js';

// A definite withdrawal takes priority over any local cover or case study.
// Unavailability is distinct: the reviewed snapshot remains usable offline.
export async function resolveProject(request, url, env, path) {
  const { admin } = config(url, env);
  if (!admin) return;
  try {
    const { payload, status } = await upstream(request, admin, path.slice(1), '/projects/[slug]');
    if (status === 404 || status === 410) return { missing: true };
    if (status !== 200 || !isSuccessEnvelope(payload)) return;
    const item = payload.data;
    if (item?.visible === false) return { missing: true };
    const entry = projectEntry(item);
    if (entry?.path !== path) return;
    // Reuse precisely the reader fields. Never serialize an unreviewed API envelope.
    const project = {
      slug: entry.slug,
      title: entry.title,
      summary: entry.description,
      content: string(item.content) || string(item.description),
      category: string(item.category),
      techStack: Array.isArray(item.techStack) ? item.techStack.map(string) : [],
      liveUrl: string(item.liveUrl),
      repoUrl: string(item.repoUrl),
      imageUrl: entry.remote,
      images: list(item.images)
        .map(({ url, alt, caption }) => ({
          url: publicImage(url, 'projects'),
          alt: string(alt),
          caption: string(caption),
        }))
        .filter((image) => image.url),
    };
    return { entry, project };
  } catch {
    return;
  }
}

const scriptData = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');

// Cloudflare streams the Astro shell. All remote text is escaped, including
// the non-executable JSON that saves the browser a second Admin round trip.
export function projectResponse(request, template, { entry, project }) {
  const path = entry.path;
  const info = metadata(path, entry);
  const headers = new Headers(template.headers);
  for (const name of ['content-length', 'etag', 'last-modified']) headers.delete(name);
  headers.set('Cache-Control', 'private, no-store');
  if (request.method === 'HEAD') return new Response(null, { headers });
  const cover = entry.image ? '/assets/' + entry.image : entry.remote;
  const details = [
    '<div class="eyebrow">Work / ' +
      escape(entry.type) +
      '</div><h1>' +
      escape(entry.title) +
      '</h1>',
    '<article><p class="lead">' + escape(info.description) + '</p>',
    cover ? '<figure class="cover"><img src="' + escape(cover) + '" alt=""></figure>' : '',
    project.content ? '<p>' + escape(project.content) + '</p>' : '',
    '<a href="/projects" class="plain">← All work</a></article>',
    '<script id="initial-project" type="application/json">' + scriptData(project) + '</script>',
  ].join('');
  const replace = (value, html = false) => ({
    element: (el) => el.setInnerContent(value, { html }),
  });
  const attribute = (name, value) => ({ element: (el) => el.setAttribute(name, escape(value)) });
  const rewriter = new globalThis.HTMLRewriter()
    .on('title', replace(info.title))
    .on('link[rel="canonical"]', attribute('href', info.canonical))
    .on('meta[property="og:url"]', attribute('content', info.canonical))
    .on('meta[name="description"]', attribute('content', info.description))
    .on(
      'script[type="application/ld+json"]',
      replace(scriptData(structuredData(path, entry)), true)
    )
    .on('body, #panel', attribute('data-route', path))
    .on('#content', replace(details, true));
  for (const key of ['title', 'description', 'image']) {
    rewriter.on(
      'meta[property="og:' + key + '"], meta[name="twitter:' + key + '"]',
      attribute('content', info[key])
    );
  }
  return rewriter.transform(new Response(template.body, { headers }));
}
