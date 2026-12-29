import { mailbox, profileRows, publicSocialLinks } from './contract.js';
import { directory } from '../../shared/catalog.js';

// Public Admin /links and /about, verified 2026-12-28. Keep only public
// labels and destinations. There are no database IDs, sessions or query data.
export const headline = 'AI-Augmented Engineer';
export const snapshot = [
  ['Github', 'https://github.com/naufalrf4'],
  ['LinkedIn', 'https://linkedin.com/in/naufalrf'],
  ['Instagram', 'https://instagram.com/naufalrzqf'],
  ['Contact Mail', mailbox],
  ['Personal Website', 'https://naufalrf.net/'],
  ['Anonymous Message', 'https://ngl.naufalrf.net/'],
  ['Receipt Photobooth Jabodetabek', 'https://photobon.id/'],
].map(([label, url], order) => ({ label, url, order }));

export const networks = {
  github: 'GitHub',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  instagram: 'Instagram',
  twitter: 'X',
  email: 'Email',
};
const channels = [
  ['github', /(^|\.)github\.com$/, /github/i],
  ['linkedin', /(^|\.)linkedin\.com$/, /linkedin/i],
  ['instagram', /(^|\.)instagram\.com$/, /instagram/i],
  ['twitter', /(^|\.)(twitter|x)\.com$/, /twitter|\bx\b/i],
  ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/, /youtube/i],
];
function platformOf(row, url) {
  if (row.url === mailbox) return 'email';
  const domain = channels.find(([, host]) => host.test(url.hostname));
  if (domain) return domain[0];
  const hint = row.label + ' ' + (row.icon || '');
  return channels.find(([, , keyword]) => keyword.test(hint))?.[0];
}
function localPath(url) {
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'ngl.naufalrf.net') return '/ngl';
  if (host === 'links.naufalrf.net') return '/links';
  if (!['naufalrf.net', '3d.naufalrf.net'].includes(host)) return;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/' && url.hash === '#guestbook') return '/guestbook';
  if (path === '/contact' && url.hash === '#booking') return '/contact/meeting';
  if (path === '/ai-chatbot') return '/chat';
  if (path === '/blogs') return '/publications';
  if (Object.hasOwn(directory, path) || /^\/projects\/[a-z\d][\w-]{0,159}$/i.test(path))
    return path;
}

// Admin's about.socialLinks is derived from profile links. Prefer each
// explicit CMS label, using the profile for extra supported social links.
export function linkGroups(rows, about) {
  const links = profileRows(rows);
  for (const { platform, url } of publicSocialLinks(about?.socialLinks)) {
    if (Object.hasOwn(networks, platform))
      links.push({ label: networks[platform], icon: platform, url });
  }
  const unique = new Map();
  for (const row of links) {
    const url = new URL(row.url);
    const path = localPath(url);
    if (path === '/links') continue;
    const platform = path ? undefined : platformOf(row, url);
    const key =
      path ||
      row.url
        .toLowerCase()
        .replace(/^https:\/\/www\./, 'https://')
        .replace(/\/+$/, '');
    if (!unique.has(key) || (platform && !unique.get(key).platform)) {
      const label = path === '/ngl' && /^ngl$/i.test(row.label) ? 'Anonymous Message' : row.label;
      unique.set(key, { label, url: row.url, path, platform });
    }
  }
  const result = { profiles: [], destinations: [] };
  for (const entry of unique.values())
    result[entry.platform ? 'profiles' : 'destinations'].push(entry);
  return result;
}
