// The Worker and browser use this closed vocabulary. No URLs, slugs, query
// values, labels, referrers, session IDs or free text enter an event.
const pages = new Set([
  '/',
  '/about',
  '/achievements',
  '/projects',
  '/projects/[slug]',
  '/playground',
  '/playground/[slug]',
  '/publications',
  '/publications/[slug]',
  '/overview',
  '/services',
  '/cv',
  '/contact',
  '/contact/meeting',
  '/guestbook',
  '/chat',
  '/links',
  '/ngl',
  '/404',
]);
const controls = new Set(['profile-link', 'play', 'map', 'radio', 'cv']);
export function pageName(path) {
  if (pages.has(path)) return path;
  const match = /^\/(projects|playground|publications)\/[a-z0-9][a-z0-9_-]{0,159}$/i.exec(path);
  if (match) return '/' + match[1] + '/[slug]';
}
export function analyticsEvent(page, action) {
  if (!pages.has(page)) return;
  if (action === 'view') return { page, eventType: 'pageview', entityType: 'page' };
  if (controls.has(action)) return { page, eventType: 'click', entityType: action };
}
