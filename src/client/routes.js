import { metadata, structuredData } from '../shared/catalog.js';

export function currentRoute() {
  const { pathname, hash, search } = location;
  if (hash.startsWith('#/')) return hash.slice(1);
  if (hash === '#guestbook') return '/guestbook';
  const path = pathname.replace(/\/$/, '') || '/';
  if (path === '/contact' && hash === '#booking') return '/contact/meeting';
  if (path === '/index.html') return '/';
  if (path === '/ai-chatbot') return '/chat';
  if (path === '/auth/signin') return '/auth/sign-in';
  if (path === '/blogs') return '/publications';
  return path === '/projects' ? path + search : path;
}

export function bindLinks(root) {
  for (const link of root.querySelectorAll('a[href^="#/"]')) {
    const path = link.getAttribute('href').slice(1);
    link.dataset.path = path;
    link.setAttribute('href', path);
  }
  for (const link of root.querySelectorAll('a[href="/cv"]')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    delete link.dataset.path;
  }
}

export function updateHead(path, project) {
  const meta = metadata(path, project);
  const head = document.head;
  document.title = meta.title;
  head.querySelector('link[rel=canonical]').href = meta.canonical;
  for (const key of ['title', 'description', 'image']) {
    head.querySelector('meta[property="og:' + key + '"]').content = meta[key];
    head.querySelector('meta[name="twitter:' + key + '"]').content = meta[key];
  }
  head.querySelector('meta[property="og:url"]').content = meta.canonical;
  head.querySelector('meta[property="og:type"]').content = path.startsWith('/publications/')
    ? 'article'
    : 'website';
  head.querySelector('meta[name=description]').content = meta.description;
  head.querySelector('meta[name=robots]').content = meta.indexable
    ? 'index,follow'
    : 'noindex,follow';
  head.querySelector('script[type="application/ld+json"]').textContent = JSON.stringify(
    structuredData(path, project)
  );
}

export function markLocation(path) {
  const reading = document.body.classList.contains('reading');
  for (const a of document.querySelectorAll(
    'nav a, #guide-links a[data-path], .reader-toolbar a[data-path]:not([data-resume])'
  )) {
    const root = a.dataset.path;
    if (path === root || (root !== '/' && path.startsWith(root + '/')))
      a.setAttribute('aria-current', reading || root === '/' ? 'page' : 'location');
    else a.removeAttribute('aria-current');
  }
}
