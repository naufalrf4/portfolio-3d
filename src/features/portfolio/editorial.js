import { linkGroups } from '../social/links.js';
import { mailbox } from '../social/contract.js';
import { snapshot } from './portfolio-snapshot.js';
import { updateProfile } from './profile.js';
import { element, escape, externalLink, list, string, safeUrl } from './reader-elements.js';

export function publications(rows) {
  const articles = [];
  for (const item of list(rows)) {
    // The public thesis record was published with a legacy HTTP repository URL.
    const target = string(item.url).replace(
      /^http:\/\/repository\.ipb\.ac\.id\/handle\//,
      'https://repository.ipb.ac.id/handle/'
    );
    const url = safeUrl(target);
    const title = string(item.title);
    if (url && title)
      articles.push({ title, url: url.href, source: string(item.source) || 'Article' });
  }
  return articles;
}

// Ship the complete public snapshot for readers without JavaScript. Only the
// normalized public fields below enter static HTML, never the full API payload.
const outgoing = 'target="_blank" rel="noopener noreferrer"';
export const savedPublications = publications(snapshot.blogs.blogs)
  .map(
    (item) =>
      `<a class="blog-line" href="${escape(item.url)}" ${outgoing}><small>${escape(item.source)}</small>${escape(item.title)} ↗</a>`
  )
  .join('');

export function showPublications(main, rows) {
  const host = main.querySelector('#article-list');
  if (!host || !Array.isArray(rows)) return;
  const focused = host.contains(document.activeElement) && document.activeElement.href;
  const links = publications(rows).map((item) => {
    const link = externalLink(item.title, item.url, 'blog-line');
    link.prepend(element('small', item.source));
    return link;
  });
  if (rows.length && !links.length) return;
  host.replaceChildren(...links);
  main.querySelector('#elsewhere').hidden = !links.length;
  if (focused) links.find((anchor) => anchor.href === focused)?.focus({ preventScroll: true });
}

export function showAbout(main, path, about) {
  if (path === '/about') updateProfile(main, about);
  if (path === '/contact' && Array.isArray(about.socialLinks)) {
    const links = linkGroups([], about)
      .profiles.filter((item) => item.url !== mailbox)
      .map((item) => externalLink(item.label, item.url, 'social-link'));
    main.querySelector('.socials').replaceChildren(...links);
  }
}
