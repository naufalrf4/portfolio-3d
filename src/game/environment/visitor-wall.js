import * as T from 'three';
import { initials } from '../../features/guestbook/entries.js';
import { asset } from '../../shared/assets.js';
import { stopNumber } from '../../shared/paths.js';
import { lines } from './projection-paint.js';

const paper = '#fff5df';
const ink = '#090a1e';
const number = (n) => String(n).padStart(2, '0');
const locationLabel = '~/nau  /  ' + number(stopNumber(5));
const source = (row) => (Number.isInteger(row.pilot) ? asset('pilots.webp') : row.avatar);

// The ordered source also belongs to the reader. Shuffle only a copy when
// entering the island; paging the resulting deck in either direction is stable.
export function mixNotes(rows, previous, random = Math.random) {
  const deck = rows.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  if (deck.length > 1 && previous && sameNote(deck[0], previous)) deck.push(deck.shift());
  return deck;
}
const sameNote = (a, b) =>
  a.title === b.title &&
  a.author === b.author &&
  a.avatar === b.avatar &&
  a.pilot === b.pilot &&
  a.date === b.date;

export function sameNotes(a, b) {
  return a.length === b.length && a.every((row, i) => sameNote(row, b[i]));
}

function portrait(ctx, row, img, x, y, size, accent) {
  ctx.save();
  ctx.fillStyle = accent;
  ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
  if (img?.complete && img.naturalWidth) {
    const pilot = Number.isInteger(row.pilot);
    const w = img.naturalWidth / (pilot ? 6 : 1);
    const h = img.naturalHeight;
    const crop = Math.min(w, h);
    ctx.drawImage(
      img,
      (pilot ? row.pilot * w : 0) + (w - crop) / 2,
      (h - crop) / 2,
      crop,
      crop,
      x,
      y,
      size,
      size
    );
  } else {
    ctx.fillStyle = ink;
    ctx.font = size * 0.64 + 'px Cover,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(initials(row.author), x + size / 2, y + size * 0.72, size * 0.95);
  }
  ctx.restore();
}

// One 640-unit column stays in the portrait camera. The wings carry the
// featured writer and the next three messages when the camera pans out.
function drawPage(ctx, images, { rows, index, count, primary, secondary }) {
  const first = rows[0];
  ctx.fillStyle = '#090a20f4';
  ctx.fillRect(0, 0, 1920, 480);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 1920, 8);
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 472, 1920, 8);
  for (const x of [640, 1280]) {
    ctx.fillStyle = '#433f62';
    ctx.fillRect(x - 2, 8, 4, 464);
    ctx.fillStyle = secondary;
    ctx.fillRect(x - 3, 8, 6, 53);
    ctx.fillStyle = primary;
    ctx.fillRect(x - 3, 419, 6, 53);
  }
  ctx.fillStyle = paper;
  ctx.font = '58px Cover,sans-serif';
  ctx.fillText('GUESTBOOK', 668, 60);
  ctx.font = 'bold 31px monospace';
  ctx.fillStyle = secondary;
  ctx.textAlign = 'right';
  ctx.fillText(first.author ? number(index + 1) + ' / ' + number(count) : '', 1251, 54);
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(locationLabel, 1573, 54);
  if (first.author) {
    ctx.save();
    // The pilot-coloured offset ink sits behind the featured visitor, away
    // from the message text and the rooftop's antenna on the left.
    ctx.translate(379, 222);
    ctx.rotate(-0.044);
    ctx.fillStyle = primary;
    ctx.fillRect(-124, -124, 276, 276);
    ctx.fillStyle = paper;
    ctx.fillRect(-148, -148, 296, 296);
    portrait(ctx, first, images.get(source(first)), -138, -138, 276, secondary);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = paper;
    ctx.font = 'bold 46px sans-serif';
    lines(ctx, first.author, 379, 436, 490, 52, 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = secondary;
    ctx.font = 'bold 32px monospace';
    ctx.fillText(rows.length > 3 ? 'MORE NOTES' : 'IN FOCUS', 1312, 54);
    if (rows.length <= 3) {
      ctx.fillStyle = paper;
      ctx.font = 'bold 46px sans-serif';
      lines(ctx, first.title, 1312, 120, 570, 54, 7);
    }
    for (const [i, row] of rows.entries()) {
      const x = i < 3 ? 640 : 1280;
      const y = 70 + (i % 3) * 120;
      const tint = i ? secondary : primary;
      ctx.fillStyle = i ? '#18182f' : '#282740';
      ctx.fillRect(x + 14, y, 612, 115);
      ctx.fillStyle = tint;
      ctx.fillRect(x + 14, y, i ? 4 : 9, 115);
      if (!i) ctx.fillRect(x + 14, y, 108, 4);
      portrait(ctx, row, images.get(source(row)), x + 38, y + 17, 80, tint);
      ctx.fillStyle = secondary;
      ctx.font = 'bold 32px sans-serif';
      lines(ctx, row.author, x + 144, y + 31, 465, 34, 1);
      ctx.fillStyle = paper;
      ctx.font = '33px sans-serif';
      lines(ctx, row.title, x + 144, y + 67, 465, 36, 2);
    }
  } else {
    ctx.fillStyle = paper;
    ctx.font = '60px Cover,sans-serif';
    ctx.fillText(first.title, 668, 256, 560);
    ctx.font = '34px sans-serif';
    lines(ctx, first.sub, 668, 308, 554, 42, 3);
  }
  if (count > 1) {
    ctx.textAlign = 'center';
    ctx.fillStyle = secondary;
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('‹', 701, 466);
    ctx.fillText('›', 1219, 466);
    ctx.fillStyle = '#454359';
    ctx.fillRect(759, 448, 402, 7);
    ctx.fillStyle = primary;
    ctx.fillRect(759 + (350 * index) / (count - 1), 445, 52, 13);
  }
}

export function createVisitorWall(width, map, invalidate) {
  // Each page is half the atlas. Scroll the UV window between pages so the
  // animation costs one mesh, with no per-frame Canvas paint or upload.
  map.wrapT = T.RepeatWrapping;
  map.repeat.y = 0.5;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const ctx = map.image.getContext('2d');
  const geo = new T.PlaneGeometry(width, width / 4, 3);
  const p = geo.attributes.position;
  for (const vertex of [0, 3, 4, 7]) p.setZ(vertex, 1);
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ map, toneMapped: false, transparent: true, depthWrite: false })
  );
  mesh.name = 'Guestbook projection';
  mesh.position.y = -0.03;
  mesh.renderOrder = 1;
  const images = new Map();
  const blocked = new Set();
  const pages = [];
  let slot = 0,
    direction = 0,
    dirty = false,
    page;
  function release(url, img) {
    img.onload = img.onerror = null;
    img.removeAttribute('src');
    images.delete(url);
  }
  function show(feed, index, primary, secondary, step) {
    direction = Math.sign(step);
    if (direction) slot = 1 - slot;
    const rows = Array.from(
      { length: Math.min(6, feed.length) },
      (_, i) => feed[(index + i) % feed.length]
    );
    page = { rows, index, count: feed.length, primary, secondary };
    pages[slot] = rows;
    dirty = true;
    const sources = new Set(rows.map(source));
    for (const [url, img] of images) if (!sources.has(url)) release(url, img);
    for (const url of sources) {
      if (!url || images.has(url) || blocked.has(url)) continue;
      const img = new Image();
      images.set(url, img);
      img.decoding = 'async';
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        dirty = true;
        invalidate();
      };
      img.onerror = () => {
        // Keep the initials. Some public portraits disallow canvas reads.
        blocked.add(url);
        release(url, img);
      };
      img.src = url;
    }
  }
  function update(progress, approach) {
    // Recess the centre on approach to keep its text in the phone frustum.
    // Only depth changes, so both outer edges stay anchored to the roof.
    mesh.scale.z = 0.45 + 0.72 * approach;
    mesh.position.z = -0.1 - mesh.scale.z;
    if (dirty) {
      const ratio = map.image.width / 1920;
      ctx.save();
      ctx.setTransform(ratio, 0, 0, ratio, 0, (slot * map.image.height) / 2);
      ctx.clearRect(0, 0, 1920, 480);
      drawPage(ctx, images, page);
      ctx.restore();
      map.needsUpdate = true;
      dirty = false;
    }
    const slide = 1 - T.MathUtils.smootherstep(progress, 0, 1);
    map.offset.y = (1 - slot + direction * slide) * 0.5;
  }
  function noteAt(uv) {
    // Follow the texture window even while two pages are sliding past the camera.
    const v = uv.y + map.offset.y * 2;
    const rows = pages[1 - (Math.floor(v) % 2)];
    if (!rows) return;
    const column = Math.floor(uv.x * 3);
    const y = (1 - (v - Math.floor(v))) * 480;
    if (!column || (column === 2 && rows.length <= 3) || y < 70 || y >= 430) return rows[0];
    return rows[(column - 1) * 3 + Math.floor((y - 70) / 120)] || rows[0];
  }
  function hide() {
    mesh.visible = false;
    pages.length = 0;
    page = null;
    dirty = false;
    blocked.clear();
    for (const [url, img] of images) release(url, img);
  }
  return { mesh, show, update, hide, noteAt };
}
