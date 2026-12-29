import { linkGroups } from '../social/links.js';
import { mailbox } from '../social/contract.js';
import { snapshot } from './portfolio-snapshot.js';
import { updateProfile } from './profile.js';
import { escape, externalLink, list, string, safeUrl } from './reader-elements.js';

const publishedDate = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
});
export function publications(rows) {
  const articles = new Map();
  for (const item of list(rows)) {
    if (item.visible === false) continue;
    // The public thesis record was published with a legacy HTTP repository URL.
    const target = string(item.url).replace(
      /^http:\/\/repository\.ipb\.ac\.id\/handle\//,
      'https://repository.ipb.ac.id/handle/'
    );
    const link = safeUrl(target);
    const title = string(item.title);
    if (!link || !title) continue;
    link.search = link.hash = '';
    const url = link.href;
    if (articles.has(url)) continue;
    const date = string(item.publishedAt).slice(0, 10);
    const publishedAt =
      /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) ? date : '';
    articles.set(url, {
      title,
      url,
      source: string(item.source) || 'Article',
      description: string(item.description),
      publishedAt,
    });
  }
  return [...articles.values()];
}
export const publicationLabel = ({ source, publishedAt }) =>
  publishedAt ? source + ' · ' + publishedDate.format(new Date(publishedAt)) : source;

export const savedArticles = publications(snapshot.blogs.blogs);
export function publicationList(articles) {
  return (
    articles
      .map((item) => {
        const title = escape(item.title);
        const cite = `<small>${escape(publicationLabel(item))}</small>`;
        const href = `href="${escape(item.url)}" target="_blank" rel="noopener noreferrer"`;
        return item.description
          ? `<details class="article-record"><summary class="blog-line">${cite}<strong>${title}</strong></summary><p>${escape(item.description)}</p><a class="plain" ${href}>Read at ${escape(item.source)} ↗</a></details>`
          : `<a class="blog-line" ${href}>${cite}<strong>${title}</strong> ↗</a>`;
      })
      .join('') || '<p>No publications yet.</p>'
  );
}
export const savedPublications = publicationList(savedArticles);

export function showPublications(main, rows) {
  const host = main.querySelector('#article-list');
  if (!host || !Array.isArray(rows)) return;
  const focused =
    host.contains(document.activeElement) &&
    document.activeElement.closest('.blog-line')?.querySelector('strong')?.textContent;
  const open = new Set(
    [...host.querySelectorAll('details[open] strong')].map((node) => node.textContent)
  );
  host.innerHTML = publicationList(publications(rows));
  for (const title of host.querySelectorAll('.blog-line strong')) {
    const details = title.closest('details');
    if (details && open.has(title.textContent)) details.open = true;
    if (title.textContent === focused) title.closest('.blog-line').focus({ preventScroll: true });
  }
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
