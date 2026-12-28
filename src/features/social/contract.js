// Shared by the reader and the Pages boundary. The only published mailbox
// is the same one used on Contact. Never expose a phone or a private row.
export const maxMessage = 500;
export const mailbox = 'mailto:contact@naufalrf.net';
export function messageText(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  return text.length <= maxMessage ? text : '';
}

const phone = /(?:\d[\s().+-]*){9,}/;
const email = /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i;
const privateHost =
  /(?:^|\.)(?:wa\.me|whatsapp\.com|whatsapp\.net|tel\.link|signal\.me|localhost)$/i;
function destination(raw) {
  if (typeof raw !== 'string' || raw.length > 2048) return;
  if (raw.trim().toLowerCase() === mailbox) return mailbox;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return;
    if (privateHost.test(url.hostname.replace(/\.$/, '')) || !url.hostname.includes('.')) return;
    const path = decodeURIComponent(url.pathname);
    if (phone.test(path) || email.test(path)) return;
    // Keep public video IDs and timestamps. Never forward tracking parameters,
    // callback fragments, authentication query values or signed media URLs.
    const video = /(?:^|\.)(youtube\.com|youtu\.be)$/i.test(url.hostname);
    for (const key of new Set(url.searchParams.keys())) {
      if (
        !video ||
        !['v', 'list', 't'].includes(key) ||
        !/^[\w-]{1,80}$/.test(url.searchParams.get(key))
      )
        url.searchParams.delete(key);
      else url.searchParams.set(key, url.searchParams.get(key));
    }
    if (!['#guestbook', '#booking'].includes(url.hash)) url.hash = '';
    return url.href;
  } catch {
    return;
  }
}
export function profileRows(rows) {
  if (!Array.isArray(rows)) return [];
  const links = [];
  for (const row of rows) {
    if (!row || (row.visible !== undefined && row.visible !== true)) continue;
    const url = destination(row.url);
    const label = typeof row.label === 'string' ? row.label.trim() : '';
    if (!url || !label || label.length > 140 || phone.test(label) || email.test(label)) continue;
    const icon =
      typeof row.icon === 'string' && /^[\w-]{1,40}$/.test(row.icon) && !phone.test(row.icon)
        ? row.icon
        : null;
    const order = Number.isSafeInteger(row.order) ? row.order : links.length;
    links.push({ label, url, icon, order });
  }
  return links.sort((a, b) => a.order - b.order);
}

// Admin projects visible profile links into a second, smaller shape on About.
// Apply the same destination policy before that feed reaches Contact or Links.
const platforms = new Set([
  'email',
  'github',
  'linkedin',
  'twitter',
  'instagram',
  'youtube',
  'website',
]);
export function publicSocialLinks(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (!platforms.has(row?.platform) || (row.visible !== undefined && row.visible !== true))
      return [];
    const url = destination(row.url);
    return url ? [{ platform: row.platform, url }] : [];
  });
}
