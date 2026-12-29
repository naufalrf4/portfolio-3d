export function safeUrl(input) {
  if (typeof input !== 'string' || input.length > 8192) return;
  try {
    const u = new URL(input);
    if (u.protocol === 'https:' && !u.username && !u.password) return u;
  } catch {}
}
export const string = (value) => (typeof value === 'string' ? value.trim() : '');
export const list = (value) =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];
export function element(tag, content, style) {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (style) node.className = style;
  return node;
}
export function externalLink(label, value, style = 'plain') {
  const url = safeUrl(value);
  if (!url) return null;
  const a = element('a', label + ' ↗', style);
  a.href = url.href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

// A small Markdown subset for CMS case studies and chat. Untrusted HTML stays
// plain text. Only explicit HTTPS anchors become clickable.
export function markdown(host, text, headingTag = 'h3') {
  let collection = null,
    block = null;
  for (const raw of string(text).split(/\r?\n/)) {
    const row = raw.trim();
    if (row.startsWith('```')) {
      if (block) block = null;
      else {
        block = element('pre');
        host.append(block);
      }
      collection = null;
      continue;
    }
    if (block) {
      block.append(raw + '\n');
      continue;
    }
    if (!row) {
      collection = null;
      continue;
    }
    const bullet = /^[-*+]\s/.test(row);
    const heading = /^#{1,6}\s/.test(row);
    if (!bullet) collection = null;
    else if (!collection) {
      collection = element('ul');
      host.append(collection);
    }
    const node = element(bullet ? 'li' : heading ? (headingTag === 'h2' ? 'h2' : 'h3') : 'p');
    const line = heading || bullet ? row.replace(/^(?:#{1,6}|[-*+])\s+/, '') : row;
    for (const part of line.split(
      /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https:\/\/[^)\s]+\))/g
    )) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (link) node.append(externalLink(link[1], link[2], 'inline-link') || link[1]);
      else if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
        node.append(element('strong', part.slice(2, -2)));
      else if (part.startsWith('`') && part.endsWith('`') && part.length > 2)
        node.append(element('code', part.slice(1, -1)));
      else node.append(part);
    }
    (collection || host).append(node);
  }
}
// Static snapshots are rendered at build time. Live updates use text nodes.
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function escape(value) {
  return string(value).replace(/[&<>"']/g, (char) => entities[char]);
}

// Public image assets are unsigned. Resume pages use a dedicated preview endpoint.
export function publicImage(input, prefix) {
  const url = safeUrl(input);
  if (
    url?.origin !== 'https://assets.naufalrf.net' ||
    !url.pathname.startsWith('/' + prefix + '/') ||
    url.search ||
    url.hash
  )
    return;
  if (/%(?:2f|5c|2e|00)/i.test(url.pathname)) return;
  return url.href;
}
export function picture(src, alt = '') {
  const image = element('img');
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.onerror = () => image.remove();
  image.src = src;
  return image;
}
