import { asset } from '../../shared/assets.js';
import { work, filterProjects, slide } from './projects.js';
import {
  element,
  externalLink,
  markdown,
  picture,
  publicImage,
  string,
  list,
} from './reader-elements.js';

const covers = new Set(work.map(([slug]) => slug));
const projectTypes = new Map([
  ['Web Development', 'Web'],
  ['IoT & Hardware', 'Hardware'],
  ['Desktop Application', 'Desktop'],
]);
export const projectPath = /^\/projects\/[a-z0-9][a-z0-9_-]{0,159}$/i;
const imageUrl = (value) => publicImage(value, 'projects');

// Both readers share the same allowlisted CMS covers and bundled alternatives.
export function projectEntry(project) {
  const slug = string(project?.slug);
  const title = string(project?.title);
  const path = '/projects/' + slug;
  if (!projectPath.test(path) || !title || project.visible === false) return;
  const type = projectTypes.get(project.category) || 'Other';
  const tech = Array.isArray(project.techStack)
    ? project.techStack.map(string).filter(Boolean).join(' · ')
    : '';
  const remote =
    imageUrl(project.imageUrl) ||
    list(project.images)
      .map((item) => imageUrl(item.url))
      .find(Boolean);
  return {
    slug,
    title,
    type,
    path,
    sub: tech || type,
    description: string(project.summary),
    image: covers.has(slug) ? 'work/' + slug + '.webp' : undefined,
    remote,
    featured: project.featured === true,
  };
}
export function projectRows(projects) {
  const unique = new Map();
  for (const project of list(projects)) {
    const entry = projectEntry(project);
    if (entry && !unique.has(entry.slug)) unique.set(entry.slug, entry);
  }
  return [...unique.values()];
}

function localAnchor(path, label, className) {
  const anchor = element('a', label, className);
  anchor.dataset.path = path;
  anchor.href = (globalThis.location?.protocol === 'file:' ? '#' : '') + path;
  return anchor;
}

function cover(entry, alt = '') {
  const local = entry.image && asset(entry.image);
  if (!local && !entry.remote) return;
  const img = picture(local || entry.remote, alt);
  if (local && entry.remote)
    img.onerror = () => {
      img.onerror = () => img.remove();
      img.src = entry.remote;
    };
  return img;
}

const number = (index) => String(index + 1).padStart(2, '0');
function tile(entry, index) {
  const row = localAnchor(entry.path, '', 'project-tile');
  row.dataset.type = entry.type;
  row.dataset.slug = entry.slug;
  const frame = element('figure');
  const photo = cover(entry);
  if (photo) frame.append(photo);
  const meta = element('div', '', 'tile-meta');
  const arrow = element('span', '→');
  arrow.setAttribute('aria-hidden', 'true');
  meta.append(element('small', number(index)), element('small', entry.type), arrow);
  row.append(frame, meta, element('h3', entry.title));
  if (entry.description) row.append(element('p', entry.description));
  return row;
}

function feature(entry, index) {
  const row = localAnchor(entry.path, '', 'feature');
  row.dataset.slug = entry.slug;
  const copy = element('div');
  const name = element('h2', entry.title);
  const arrow = element('span', ' →');
  arrow.setAttribute('aria-hidden', 'true');
  name.append(arrow);
  copy.append(element('small', entry.type + ' / ' + number(index)), name);
  if (entry.description) copy.append(element('p', entry.description));
  row.append(copy);
  const photo = cover(entry);
  if (photo) row.append(photo);
  else row.classList.add('without-photo');
  return row;
}

export function populateArchive(main, items) {
  const archive = main.querySelector('.archive');
  if (!archive) return;
  const focused = archive.contains(document.activeElement)
    ? document.activeElement.dataset.slug
    : null;
  const tiles = items.map(tile);
  archive.replaceChildren(...tiles);
  filterProjects(
    main,
    main.querySelector('[data-filter][aria-pressed=true]')?.dataset.filter || 'All'
  );
  if (focused)
    tiles
      .find((row) => !row.hidden && row.dataset.slug === focused)
      ?.focus({ preventScroll: true });

  populateFeatured(main, items);
}

export function populateFeatured(main, items) {
  const featured = main.querySelector('.featured');
  if (!featured) return;
  const hadFocus = featured.querySelector('.feature:focus');
  const selected = featured.querySelector('.feature:not([hidden])')?.dataset.slug;
  const highlights = items.filter((item) => item.featured).slice(0, 3);
  const featuredRows = highlights.map(feature);
  const active = Math.max(
    0,
    highlights.findIndex((item) => item.slug === selected)
  );
  featuredRows.forEach((row, i) => {
    row.hidden = i !== active;
  });
  const shelf = featured.querySelector('.shelf');
  for (const button of shelf.querySelectorAll('button')) button.hidden = highlights.length < 2;
  featured.replaceChildren(shelf, ...featuredRows);
  featured.hidden = !featuredRows.length;
  if (featuredRows.length) slide(main, 0);
  if (hadFocus) featuredRows[active]?.focus({ preventScroll: true });
}

function gallery(article, project, entry) {
  const gallery = element('div', '', 'image-strip');
  const seen = new Set([entry.remote]);
  for (const item of list(project.images)) {
    const url = imageUrl(item.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const frame = element('figure');
    const caption = string(item.caption);
    const image = picture(url, string(item.alt) || caption || entry.title);
    image.onerror = () => frame.remove();
    frame.append(image);
    if (caption) frame.append(element('figcaption', caption));
    gallery.append(frame);
  }
  if (gallery.children.length) article.append(gallery);
}

function projectView(main, label, heading, article) {
  article.append(localAnchor('/projects', '← All work', 'plain'));
  main.replaceChildren(element('div', label, 'eyebrow'), element('h1', heading), article);
  document.title = heading + ' · nauatdev';
}

export function showProject(main, project, entry) {
  const article = element('article');
  if (entry.description) article.append(element('p', entry.description, 'lead'));
  const photo = cover(entry, entry.title + ' project cover');
  if (photo) {
    const frame = element('figure', '', 'cover');
    frame.append(photo);
    article.append(frame);
  }
  const body = string(project.content) || string(project.description);
  if (body && body !== entry.description) markdown(article, body, 'h2');
  if (entry.sub !== entry.type)
    article.append(element('h2', 'Technology'), element('p', entry.sub));
  gallery(article, project, entry);
  for (const [label, url] of [
    ['Live site', project.liveUrl],
    ['Repository', project.repoUrl],
    ['Read full project', 'https://naufalrf.net' + entry.path],
  ]) {
    const link = externalLink(label, url);
    if (link) article.append(link);
  }
  projectView(main, 'Work / ' + entry.type, entry.title, article);
}

export function projectUnavailable(main, { missing = false, retry } = {}) {
  const article = element('article');
  const status = element(
    'p',
    missing
      ? 'This project isn’t published.'
      : 'I couldn’t load the project details. Please try again.',
    'lead'
  );
  status.setAttribute('role', 'status');
  article.append(status);
  if (retry) {
    const button = element('button', 'Try again', 'btn');
    button.type = 'button';
    button.onclick = () => {
      button.disabled = true;
      status.textContent = 'Loading project details…';
      retry();
    };
    article.append(button);
  }
  projectView(
    main,
    missing ? '404 / Work' : 'Work',
    missing ? 'Project not found.' : 'Project unavailable.',
    article
  );
}
