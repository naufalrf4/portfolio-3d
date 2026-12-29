import { projectionArt } from '../../features/portfolio/reader-art.js';
import { articleArt } from '../../features/portfolio/article-art.js';
import { publicImage } from '../../features/portfolio/reader-elements.js';
import { asset } from '../../shared/assets.js';
import { stopNumber, stops } from '../../shared/paths.js';

const paper = '#fff5df';
const ink = '#090a1e';
const two = (n) => String(n).padStart(2, '0');

// Keep text at a fixed reading size, including long unbroken names and URLs.
export function lines(ctx, value, x, y, width, lineHeight, limit) {
  const words = value.trim().replace(/\s+/g, ' ').split(' ');
  let line = '';
  function push() {
    if (--limit > 0) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      return true;
    }
    const chars = Array.from(line);
    while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
    ctx.fillText(chars.join('') + '…', x, y);
    return false;
  }
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line && !push()) return;
    line = '';
    for (const letter of word) {
      if (ctx.measureText(line + letter).width > width) {
        if (!push()) return;
        line = '';
      }
      line += letter;
    }
  }
  if (line) ctx.fillText(line, x, y);
}

// The server supplies prose and images. Only original, self-contained artwork
// is allowed to enter a data URI, never a URL or SVG supplied by a visitor.
export function projectionSource(area, index, entry) {
  const profile = area === 1 || area === 9;
  const path = ['/contact/meeting', '/links', '/contact'].includes(entry.path)
    ? entry.path
    : stops[area].path;
  if (profile) {
    const mark = typeof entry.image === 'string' && entry.image.replace(/^\/assets\//, '');
    if (/^profile\/[\w-]+\.webp$/.test(mark)) return asset(mark);
    return publicImage(entry.image, 'about') || asset('portrait.webp');
  }
  if (area === 2 || area === 3) {
    const folder = area === 2 ? 'achievements' : 'projects';
    if (/^(awards|work)\/[\w-]+\.webp$/.test(entry.image)) return asset(entry.image);
    return publicImage(entry.remote || entry.image, folder);
  }
  const drawing = area === 7 && entry.title ? articleArt(entry.title) : projectionArt(path, index);
  if (drawing) return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(drawing);
}

export function drawPanel(canvas, area, index, deck, action, primary, secondary) {
  const entry = deck[index];
  const c = canvas.getContext('2d');
  const scale = canvas.width / 1024;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.clearRect(0, 0, 1024, 512);
  c.save();
  c.beginPath();
  c.moveTo(48, 0);
  c.lineTo(666, 0);
  c.lineTo(640, 421);
  c.lineTo(0, 421);
  c.lineTo(0, 48);
  c.closePath();
  c.clip();
  c.fillStyle = '#090922f5';
  c.fillRect(0, 0, 666, 421);
  c.fillStyle = '#292749';
  for (let y = 0; y < 415; y += 10) {
    for (let x = 595 + (y % 20); x < 666; x += 16) c.fillRect(x, y, 3, 3);
  }
  c.fillStyle = secondary;
  c.fillRect(0, 0, 666, 5);
  c.fillStyle = primary;
  c.fillRect(0, 0, 339, 58);
  c.fillStyle = ink;
  c.font = 'bold 34px monospace';
  c.fillText('~/nau  /  ' + two(stopNumber(area)), 55, 40);
  if (deck.length > 1) {
    c.fillStyle = secondary;
    c.textAlign = 'right';
    c.fillText(two(index + 1) + ' / ' + two(deck.length), 600, 43);
    c.textAlign = 'left';
  }
  c.fillStyle = primary;
  c.font = '100px Cover, sans-serif';
  c.fillText(stops[area].name.toUpperCase(), 35, 153, 562);
  c.fillStyle = paper;
  c.font = '70px Cover, sans-serif';
  const short = c.measureText(entry.title).width <= 554;
  lines(c, entry.title, 38, short ? 255 : 235, 554, 66, 2);
  c.fillStyle = secondary;
  c.font = 'bold 38px sans-serif';
  lines(c, entry.sub || '', 39, short ? 319 : 353, 563, 42, 2);
  c.restore();

  // The low rail is the pick target. Give each end a visible arrow only
  // on a deck where the corresponding previous/next action is available.
  c.fillStyle = primary;
  c.beginPath();
  c.moveTo(0, 436);
  c.lineTo(1024, 436);
  c.lineTo(993, 512);
  c.lineTo(0, 512);
  c.fill();
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.font = 'bold 40px monospace';
  c.fillText(action.toUpperCase() + '  →', 502, 488, 666);
  if (deck.length > 1) {
    c.font = 'bold 66px sans-serif';
    c.fillText('‹', 60, 494);
    c.fillText('›', 945, 494);
  }
  c.textAlign = 'left';
  c.fillStyle = secondary;
  c.fillRect(675, 0, 104, 5);
  for (let x = 791; x < 832; x += 14) c.fillRect(x, 0, 6, 5);
}

function photo(c, image, x, y, width, height) {
  if (!image) {
    c.save();
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.font = height * 0.76 + 'px Cover,sans-serif';
    c.fillText('N', x + width / 2, y + height * 0.76);
    c.restore();
    return;
  }
  // The studio portrait has generous headroom. Crop only this known
  // photograph, never an organization mark or a new CMS image.
  if (image.getAttribute('src') === asset('portrait.webp')) {
    const size = image.naturalWidth;
    c.drawImage(image, size * 0.17, size * 0.21, size * 0.68, size * 0.68, x, y, width, height);
    return;
  }
  const f = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * f,
    h = image.naturalHeight * f;
  c.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}
// The compact cards show the next two records. Keep source imagery at its
// own aspect ratio and reserve enough room for names, even without a cover.
export function drawPreview(canvas, area, index, entry, image, primary, secondary) {
  const c = canvas.getContext('2d');
  const scale = canvas.width / 448;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.clearRect(0, 0, 448, 224);
  c.save();
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(448, 0);
  c.lineTo(448, 195);
  c.lineTo(419, 224);
  c.lineTo(0, 224);
  c.closePath();
  c.clip();
  c.fillStyle = '#11112bf9';
  c.fillRect(0, 0, 448, 224);
  c.fillStyle = secondary;
  c.fillRect(0, 0, 448, 5);
  c.fillRect(0, 0, 7, 224);
  c.fillStyle = primary;
  c.fillRect(0, 0, 88, 49);
  c.fillStyle = ink;
  c.font = 'bold 34px monospace';
  c.fillText(two(index + 1), 20, 37);
  c.fillStyle = secondary;
  c.font = 'bold 51px sans-serif';
  c.fillText('→', 383, 52);
  let x = 23;
  if (image) {
    const mark = area === 1 || area === 9;
    if (mark) {
      c.fillStyle = paper;
      c.fillRect(19, 63, 143, 143);
      photo(c, image, 24, 68, 133, 133);
    } else if (area === 7) {
      c.fillStyle = secondary;
      c.fillRect(18, 72, 150, 105);
      photo(c, image, 18, 72, 150, 105);
    } else {
      photo(c, image, 16, 52, 156, 166);
    }
    x = 189;
  }
  c.fillStyle = paper;
  c.font = '48px Cover, sans-serif';
  const width = 420 - x;
  const short = c.measureText(entry.title).width <= width;
  const caption = !image && short && entry.sub;
  lines(c, entry.title, x, caption ? 122 : short ? 150 : 98, width, 49, 3);
  if (caption) {
    c.font = 'bold 33px sans-serif';
    c.fillStyle = secondary;
    lines(c, caption, x, 176, width, 34, 1);
  }
  c.restore();
}

// Layout is in image coordinates, independent of the WebGL buffer size.
export function drawPlate(canvas, area, image, primary, secondary) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, 512, 360);
  if (![1, 2, 3, 7, 9].includes(area) && image) return photo(c, image, 0, 0, 512, 360);
  c.save();
  c.fillStyle = primary;
  c.fillRect(66, 45, 420, 302);
  c.fillStyle = ink;
  c.fillRect(39, 24, 427, 304);
  c.strokeStyle = secondary;
  c.lineWidth = 5;
  c.strokeRect(39, 24, 427, 304);
  if (area === 9) {
    c.fillStyle = paper;
    c.fillRect(66, 43, 211, 271);
    c.fillStyle = ink;
    c.font = '92px Cover, sans-serif';
    c.fillText('CV', 83, 133);
    for (let i = 0; i < 5; i++) c.fillRect(84, 158 + i * 27, i === 4 ? 78 : 144, 9);
    c.fillStyle = secondary;
    c.fillRect(227, 78, 220, 220);
    photo(c, image, 235, 86, 204, 204);
  } else if (area === 1) {
    c.fillStyle = paper;
    c.fillRect(95, 7, 316, 338);
    photo(c, image, 105, 17, 296, 296);
    c.fillStyle = ink;
    c.font = 'bold 27px monospace';
    c.fillText('~/nau', 211, 338);
  } else if (image) {
    if (area === 7) {
      c.fillStyle = secondary;
      c.fillRect(49, 35, 407, 283);
    }
    if (area === 3) {
      c.fillStyle = secondary;
      for (let x = 65; x <= 120; x += 27) c.fillRect(x, 42, 13, 13);
      c.fillRect(161, 45, 279, 6);
    }
    const top = area === 3 ? 70 : 35;
    photo(c, image, 49, top, 407, 318 - top);
  } else {
    c.fillStyle = primary;
    c.font = '138px Cover, sans-serif';
    c.textAlign = 'center';
    c.fillText('~/nau', 250, 217, 388);
  }
  c.restore();
}
