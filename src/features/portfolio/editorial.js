import { linkGroups } from '../social/links.js';
import { mailbox } from '../social/contract.js';
import { snapshot } from './portfolio-snapshot.js';
import { updateProfile } from './profile.js';
import { articleArt } from './article-art.js';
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
      /^\d{4}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date)
        ? date
        : '';
    articles.set(url, {
      title,
      url,
      source: string(item.source) || 'Article',
      description: string(item.description),
      publishedAt,
    });
  }
  return [...articles.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
export const publicationLabel = ({ source, publishedAt }) =>
  publishedAt ? source + ' · ' + publishedDate.format(new Date(publishedAt)) : source;

export const savedArticles = publications(snapshot.blogs.blogs);
export function publicationList(articles) {
  return (
    articles
      .map((item, index) => {
        const heading = `${articleArt(item.title)}
          <span><small>${escape(publicationLabel(item))}</small><strong>${escape(item.title)}</strong></span>`;
        const href = `href="${escape(item.url)}" target="_blank" rel="noopener noreferrer"`;
        return item.description
          ? `<details class="article-record"${index ? '' : ' open'}>
              <summary class="blog-line">${heading}</summary>
              <div class="article-abstract"><p>${escape(item.description)}</p>
                <a class="plain" ${href} aria-label="Read ${escape(item.title)} at ${escape(item.source)}">Read at ${escape(item.source)} →</a>
              </div>
            </details>`
          : `<a class="blog-line" ${href}>${heading}</a>`;
      })
      .join('') || '<p>No publications yet.</p>'
  );
}
export const savedPublications = publicationList(savedArticles);

export function showPublications(main, rows) {
  const host = main.querySelector('#article-list');
  if (!host || !Array.isArray(rows)) return;
  const disclosure = new Map(
    [...host.querySelectorAll('details')].map((row) => [row.querySelector('a').href, row.open])
  );
  const active = host.contains(document.activeElement) && document.activeElement;
  const focused = active && (active.href || active.closest('details')?.querySelector('a')?.href);
  host.innerHTML = publicationList(publications(rows));
  for (const link of host.querySelectorAll('a')) {
    const details = link.closest('details');
    if (details && disclosure.has(link.href)) details.open = disclosure.get(link.href);
    if (link.href === focused) {
      const target =
        details && active.matches('.blog-line') ? details.querySelector('summary') : link;
      target.focus({ preventScroll: true });
    }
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
