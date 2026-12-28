import { linkGroups } from '../social/links.js';
import { mailbox } from '../social/contract.js';
import { snapshot } from './portfolio-snapshot.js';
import {
  element,
  escape,
  externalLink,
  list,
  string,
  publicImage,
  picture,
  safeUrl,
} from './reader-elements.js';

function experience(about, type) {
  return list(about.experience)
    .filter((item) => item.type === type && string(item.title))
    .map((item) => [string(item.title), string(item.organization)].filter(Boolean).join(' · '));
}

function honours(rows) {
  return list(rows)
    .filter((item) => string(item.name))
    .map((item) => ({
      name: string(item.name),
      when: [string(item.monthYear), string(item.location)].filter(Boolean).join(' · '),
      description: string(item.description),
      image: publicImage(item.photos?.[0], 'achievements'),
      url: safeUrl(item.externalUrl)?.href,
    }));
}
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
export const savedAwards = honours(snapshot.achievements.achievements)
  .map(
    (item) => `
  <details class="honour"><summary>${escape(item.name)}</summary>
    <p>${escape(item.when)}</p><p>${escape(item.description)}</p>
    ${item.url ? `<a class="plain" href="${escape(item.url)}" ${outgoing}>See event ↗</a>` : ''}
  </details>`
  )
  .join('');
export const savedPublications = publications(snapshot.blogs.blogs)
  .map(
    (item) =>
      `<a class="blog-line" href="${escape(item.url)}" ${outgoing}><small>${escape(item.source)}</small>${escape(item.title)} ↗</a>`
  )
  .join('');
export const savedExperience = (type) =>
  experience(snapshot.about, type)
    .map((label) => `<p>${escape(label)}</p>`)
    .join('');

export function showAwards(main, rows) {
  const host = main.querySelector('#award-list');
  if (!host || !Array.isArray(rows)) return;
  const open = new Set(
    Array.from(host.querySelectorAll('details[open] summary'), (node) => node.textContent)
  );
  const focused = host.contains(document.activeElement) && document.activeElement.textContent;
  const entries = honours(rows).map((item) => {
    const row = element('details', '', 'honour');
    row.open = open.has(item.name);
    row.append(element('summary', item.name));
    if (item.image) row.append(picture(item.image, item.name));
    if (item.when) row.append(element('p', item.when));
    if (item.description) row.append(element('p', item.description));
    if (item.url) row.append(externalLink('See event', item.url));
    return row;
  });
  if (rows.length && !entries.length) return;
  host.replaceChildren(...entries);
  main.querySelector('#awards').hidden = !entries.length;
  if (focused)
    entries
      .find((row) => row.firstElementChild.textContent === focused)
      ?.firstElementChild.focus({ preventScroll: true });
}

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
  if (path === '/cv') {
    const doc = safeUrl(about.resumeUrl);
    if (
      doc &&
      !doc.port &&
      (doc.hostname === 'naufalrf.net' || doc.hostname.endsWith('.r2.cloudflarestorage.com'))
    ) {
      main.querySelector('#download')?.replaceWith(externalLink('Download CV', doc.href, 'btn'));
    }
  }
  if (path === '/about' || path === '/cv') {
    if (path === '/about' && string(about.shortBio))
      main.querySelector('p.lead').textContent = about.shortBio;
    for (const [type, id] of [
      ['Work', 'experience'],
      ['Education', 'education'],
    ]) {
      const host = main.querySelector('#' + id);
      const rows = experience(about, type);
      if (host && rows.length) host.replaceChildren(...rows.map((label) => element('p', label)));
    }
  }
  if (path === '/contact' && Array.isArray(about.socialLinks)) {
    const links = linkGroups([], about)
      .profiles.filter((item) => item.url !== mailbox)
      .map((item) => externalLink(item.label, item.url, 'social-link'));
    main.querySelector('.socials').replaceChildren(...links);
  }
}
