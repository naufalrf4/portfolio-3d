// Only the public display fields of visible entries reach the wall or its 3D screen.
const dateLabel = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const text = (value) => (typeof value === 'string' ? value.trim() : '');

function avatarURL(value) {
  try {
    const url = new URL(value);
    if (
      url.origin === 'https://lh3.googleusercontent.com' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      /^\/a(?:-)?\/[a-zA-Z0-9_=-]{1,512}$/.test(url.pathname)
    )
      return url.href;
  } catch {}
}
export function initials(value) {
  return (
    text(value)
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => Array.from(word)[0])
      .join('')
      .toUpperCase() || '?'
  );
}
export function guestMessages(data) {
  if (!Array.isArray(data?.entries)) return [];
  const rows = [];
  for (const entry of data.entries) {
    const title = text(entry?.message);
    if (!title) continue;
    const item = { title, author: text(entry.user?.name) || 'Guest' };
    const avatar = avatarURL(entry.user?.image);
    if (avatar) item.avatar = avatar;
    const time = Date.parse(text(entry.createdAt));
    if (Number.isFinite(time)) item.date = new Date(time).toISOString();
    rows.push(item);
  }
  return rows;
}
export function renderWall(host, items) {
  if (!items.length) {
    const message = document.createElement('p');
    message.textContent = 'No notes yet. Leave the first one.';
    host.replaceChildren(message);
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const item of items) {
    const row = document.createElement('article');
    row.className = 'wall-entry';
    const portrait = document.createElement('span');
    portrait.className = 'wall-portrait';
    portrait.setAttribute('aria-hidden', 'true');
    portrait.textContent = initials(item.author);
    if (Number.isInteger(item.pilot)) {
      portrait.textContent = '';
      portrait.classList.add('pilot-portrait');
      portrait.style.setProperty('--face', item.pilot * 20 + '%');
    } else if (item.avatar) {
      const img = document.createElement('img');
      img.alt = '';
      img.width = 48;
      img.height = 48;
      img.loading = 'lazy';
      img.decoding = 'async';
      // Some portraits permit display but not canvas reads. Only the 3D
      // screen needs CORS to paint the image into a texture.
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => img.remove();
      img.src = item.avatar;
      portrait.append(img);
    }
    const content = document.createElement('div'),
      byline = document.createElement('div');
    const name = document.createElement('small');
    name.textContent = item.author;
    byline.append(name);
    if (item.date) {
      const timestamp = document.createElement('time');
      timestamp.dateTime = item.date;
      timestamp.textContent = dateLabel.format(new Date(item.date));
      byline.append(timestamp);
    }
    const body = document.createElement('p');
    body.textContent = item.title;
    content.append(byline, body);
    row.append(portrait, content);
    fragment.append(row);
  }
  host.replaceChildren(fragment);
}
