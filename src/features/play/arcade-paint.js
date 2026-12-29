import { drawCourse, drawRunner } from './sprint-paint.js';
import { face } from './track-ink.js';

const cyan = '#65fff2';
const ink = '#090820';
const danger = '#ff4260';

// The same dusk skyline stays in memory for the whole run. Only the road
// markings, traffic and the ship change from frame to frame.
function skyline(ctx, width, height, lane, sprint) {
  const x = width / 2,
    y = height * 0.29;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, sprint ? '#081735' : '#150e49');
  sky.addColorStop(0.22, sprint ? '#07638b' : '#883aab');
  sky.addColorStop(0.36, sprint ? '#8fe9ff' : '#ff6270');
  sky.addColorStop(0.68, '#39256b');
  sky.addColorStop(1, '#191533');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const radius = height * 0.135;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y - radius * 0.44, radius, 0, 2 * Math.PI);
  ctx.clip();
  const sun = ctx.createLinearGradient(0, y - radius * 1.44, 0, y);
  sun.addColorStop(0, sprint ? '#ebfffd' : '#fff2a4');
  sun.addColorStop(1, sprint ? '#6cfbda' : '#ff744d');
  ctx.fillStyle = sun;
  ctx.fillRect(x - radius, 0, radius * 2, y);
  if (sprint) {
    ctx.beginPath();
    ctx.arc(x + radius * 0.45, y - radius * 0.84, radius * 0.91, 0, Math.PI * 2);
    ctx.fillStyle = sky;
    ctx.fill();
  } else {
    ctx.fillStyle = '#9c397a';
    for (let i = 0; i < 7; i++)
      ctx.fillRect(x - radius, y - radius * (0.86 - i * 0.145), radius * 2, 1 + i * 0.35);
  }
  ctx.restore();

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side, 1);
    for (let layer = 0; layer < 3; layer++) {
      const size = height * (0.038 + layer * 0.049);
      let px = size * (0.55 + layer * 0.62);
      for (let i = 0; px < x; i++) {
        const v = Math.abs(Math.sin((i + 16 * layer + 4 * side) * 43.1));
        const top = -(0.5 + v * 2.15) * size;
        const tone = i % 3 ? '#8264e5' : side === 1 ? '#fb5689' : '#43bedb';
        ctx.fillStyle = (
          sprint ? ['#295977', '#183456', '#08142b'] : ['#793e90', '#37256a', '#131130']
        )[layer];
        ctx.fillRect(px, top, size, height);
        ctx.fillRect(px + size * 0.57, top - size * 0.25, size * 0.29, size * 0.3);
        ctx.fillStyle = tone;
        ctx.fillRect(px, top + 2, size * 0.9, 2);
        ctx.fillRect(px, top, 1.4, height);
        for (let row = 0; row < 24; row++) {
          ctx.fillStyle = (i + row) % 4 === 0 ? '#ffd476' : tone;
          if ((i + row * 5) % 7 < 4)
            ctx.fillRect(px + size * 0.2, top + 6 + row * size * 0.27, size * 0.26, size * 0.09);
          if ((i * row + 1) % 5 !== 0)
            ctx.fillRect(px + size * 0.59, top + 6 + row * size * 0.27, size * 0.16, size * 0.09);
        }
        px += size * (1.05 + 0.14 * v);
      }
    }
    const edge = lane * 2.13,
      bottom = height - y;
    face(ctx, '#3b2b72', [0, 0, edge + height * 0.24, bottom, 0, bottom]);
    face(ctx, '#111028', [0, 0, edge + height * 0.14, bottom, 0, bottom]);
    face(ctx, '#fa4e89', [0, 0, edge + height * 0.079, bottom, edge + height * 0.053, bottom]);
    face(ctx, '#161534', [0, 0, edge, bottom, 0, bottom]);
    for (const p of [0.335, 0.97]) {
      face(ctx, p > 0.5 ? '#8f79ea' : '#5a5189', [
        0,
        0,
        edge * p,
        bottom,
        edge * (p + 0.012),
        bottom,
      ]);
    }
    ctx.restore();
  }
}

function cube(ctx) {
  ctx.lineWidth = 2.2;
  face(ctx, '#16d8eb', [-13, -3, 0, -10, 13, -3, 13, 13, 0, 20, -13, 13], ink);
  face(ctx, '#c6fff9', [-13, -3, 0, -10, 13, -3, 0, 4]);
  face(ctx, '#008897', [0, 4, 13, -3, 13, 13, 0, 20]);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-10, 1, 3, 8);
}

function gate(ctx) {
  ctx.lineWidth = 2.5;
  face(ctx, '#630932', [-35, 19, -32, -7, -23, -16, 22, -16, 31, -7, 35, 19], ink);
  face(ctx, danger, [-34, 16, -30, -6, 29, -6, 34, 16]);
  face(ctx, '#260e2c', [-17, 19, -13, -15, 13, -15, 17, 19], danger);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    face(ctx, ink, [18, 12, 23, -3, 29, -3, 24, 12]);
    face(ctx, '#fff4de', [-10, -9, -4, -9, 10, 12, 4, 12]);
    ctx.restore();
  }
}

function ship(ctx, primary, secondary, bank) {
  ctx.rotate(bank * 0.17);
  ctx.lineWidth = 1.8;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    face(ctx, secondary + '55', [11, 8, 27, 8, 22, 54, 15, 40]);
    face(ctx, secondary, [12, 9, 26, 9, 20, 38]);
    face(ctx, '#fffdf4', [14, 9, 24, 9, 19, 27]);
    face(ctx, primary, [5, -23, 33, -3, 41, -15, 44, 11, 7, 21], ink);
    face(ctx, '#eee5fe', [8, -18, 30, -5, 42, 8, 34, 8, 13, -2]);
    face(ctx, '#413566', [7, 3, 26, -10, 31, 12, 10, 20], ink);
    face(ctx, '#1d1438', [13, -20, 20, -21, 28, -6, 29, 14, 10, 16], ink);
    face(ctx, primary, [13, -18, 19, -18, 24, -7, 11, -5]);
    ctx.fillStyle = secondary;
    ctx.fillRect(13, 6, 13, 7);
    ctx.fillStyle = '#fff';
    ctx.fillRect(14, 7, 11, 3);
    ctx.restore();
  }
  face(ctx, '#f6e6f1', [0, -43, 10, -20, 14, 11, 7, 19, -7, 19, -14, 11, -10, -20], ink);
  face(ctx, '#342359', [0, -33, 7, -20, 9, -7, 0, -1, -9, -7, -7, -20], ink);
  face(ctx, secondary, [-7, -10, -4, -22, 0, -29, 3, -22, -2, -10]);
  face(ctx, primary, [-10, -5, 0, 0, 10, -5, 7, 6, 0, 10, -7, 6]);
  face(ctx, ink, [-11, 10, 11, 10, 7, 19, -7, 19]);
  ctx.fillStyle = secondary;
  ctx.fillRect(-6, 12, 12, 3);
}

export function makeTrack(ctx, sprint) {
  const canvas = ctx.canvas;
  const backdrop = document.createElement('canvas');
  const paint = backdrop.getContext('2d', { alpha: false });
  if (!paint) return null;
  const palette = document.documentElement.style;
  const primary = palette.getPropertyValue('--red') || '#ff493e';
  const secondary = palette.getPropertyValue('--cyan') || cyan;
  let width, height, lane, horizon;

  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return false;
    const ratio = Math.min(devicePixelRatio || 1, 1.65, 1500 / canvas.clientWidth);
    if (
      width === canvas.clientWidth &&
      height === canvas.clientHeight &&
      canvas.width === Math.round(width * ratio)
    )
      return false;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    lane = Math.min(width * 0.29, height * 0.55);
    horizon = height * 0.29;
    canvas.width = backdrop.width = Math.round(width * ratio);
    canvas.height = backdrop.height = Math.round(height * ratio);
    for (const c of [ctx, paint])
      c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    skyline(paint, width, height, lane, sprint);
    return true;
  }

  function draw(run, position, burst, still) {
    if (!width) return;
    ctx.drawImage(backdrop, 0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, horizon);
    const reach = height * 0.5;
    const offset = still ? 0 : sprint ? (run.progress * 3) % 1 : run.progress;
    for (let i = 0; i < 11; i++) {
      const s = 1 / (0.5 + (i - offset) * 0.48);
      if (s > 1.46) continue;
      const w = lane * s;
      const y = reach * s;
      ctx.fillStyle = '#68539177';
      ctx.fillRect(-1.5 * w, y, 3 * w, Math.max(0.7, s * 2));
      for (const side of [-1, 1]) {
        ctx.fillStyle = cyan;
        ctx.fillRect(side * 1.5 * w - 4 * s, y - 11 * s, 8 * s, 13 * s);
        ctx.fillStyle = '#b49bff';
        ctx.fillRect(side * 0.5 * w - 1.5 * s, y - 14 * s, 3 * s, 12 * s);
      }
    }
    if (sprint) drawCourse(ctx, run, lane, reach);
    else packets(run, reach);
    if (burst && !still) {
      const t = burst.age / 0.35;
      ctx.save();
      ctx.translate((burst.lane - 1) * lane, reach);
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = burst.event === 'caught' ? cyan : danger;
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        ctx.fillRect(lane * (0.37 + t * 0.42), 0, lane * 0.19 * (1 - t), 3);
      }
      ctx.restore();
    }
    const offsetLane = still ? run.lane : position;
    ctx.translate((offsetLane - 1) * lane, reach);
    if (sprint)
      drawRunner(ctx, run, burst, lane, reach, primary, secondary, run.lane - offsetLane, still);
    else {
      ctx.translate(0, height * 0.047);
      ctx.scale(lane / 98, lane / 98);
      ship(ctx, primary, secondary, run.lane - offsetLane);
    }
    ctx.restore();
  }
  function packets(run, reach) {
    const first = run.moves.length;
    for (let i = run.turn.board.length - 1; i >= first && !run.finished; i--) {
      const target = Number(run.turn.board[i]);
      const s = 1 / (1 + (1 + i - first - run.progress) * 1.46);
      const scale = (lane * s) / 92;
      // Trace the upcoming pickup to the lane at ship depth. The floor cue
      // stays visible even when the approaching cube passes behind the ship.
      if (i === first) {
        const x = (target - 1) * lane;
        face(ctx, '#27f8de33', [
          (x - lane * 0.24) * s,
          reach * s,
          (x + lane * 0.24) * s,
          reach * s,
          x + lane * 0.24,
          reach,
          x - lane * 0.24,
          reach,
        ]);
      }
      for (let path = 0; path < 3; path++) {
        const packet = path === target;
        ctx.save();
        ctx.translate((path - 1) * lane * s, reach * s);
        if (i > first) ctx.globalAlpha = 0.68;
        ctx.scale(scale, scale);
        ctx.fillStyle = packet ? '#0c777c' : '#842240';
        ctx.beginPath();
        ctx.ellipse(0, 3, packet ? 18 : 35, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(0, packet ? -26 : -17);
        if (packet) cube(ctx);
        else gate(ctx);
        ctx.restore();
      }
    }
  }
  return { resize, draw };
}
