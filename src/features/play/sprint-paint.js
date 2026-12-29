import { face } from './track-ink.js';

const ink = '#080c21';
const paper = '#fff8e7';
const mint = '#70ffed';
const gold = '#ffd563';
const pink = '#ff6391';

// Obstacles and the pilot share the same height unit, even on a short phone.
const unit = (lane, reach) => Math.min(lane * 0.9, reach * 0.65);

function barricade(ctx) {
  ctx.fillStyle = ink;
  ctx.fillRect(-0.44, -0.93, 0.88, 0.93);
  ctx.fillStyle = '#882041';
  ctx.fillRect(-0.4, -0.87, 0.8, 0.82);
  ctx.fillStyle = pink;
  ctx.fillRect(-0.4, -0.9, 0.8, 0.09);
  ctx.fillRect(-0.4, -0.15, 0.8, 0.09);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    face(ctx, paper, [-0.22, -0.67, -0.1, -0.67, 0.22, -0.3, 0.1, -0.3]);
    ctx.restore();
  }
}

function bar(ctx, overhead) {
  const color = overhead ? mint : gold;
  if (overhead) {
    ctx.fillStyle = ink;
    for (const side of [-1, 1]) ctx.fillRect(1.43 * side - 0.05, -1.15, 0.1, 1.15);
    ctx.translate(0, -1.16);
    ctx.scale(1, -1);
  }
  ctx.fillStyle = ink;
  ctx.fillRect(-1.49, -0.43, 2.98, 0.43);
  ctx.fillStyle = color;
  ctx.fillRect(-1.47, -0.4, 2.94, 0.075);
  for (const offset of [-1, 0, 1]) {
    ctx.save();
    ctx.translate(offset, 0);
    face(ctx, color, [-0.26, -0.06, 0, -0.3, 0.26, -0.06, 0.1, -0.06, 0, -0.15, -0.1, -0.06]);
    ctx.restore();
  }
}

export function drawCourse(ctx, run, lane, reach) {
  const { board } = run.turn;
  const gate = run.moves.length;
  const depth = unit(lane, reach);
  if (board.length - gate <= 2) {
    const scale = 1 / (1 + Math.max(0, board.length - gate - run.progress) * 1.5);
    const tile = (lane * scale) / 6;
    for (let i = 0; i < 36; i++) {
      const row = i < 18 ? 0 : 1;
      ctx.fillStyle = (i + row) % 2 ? paper : ink;
      ctx.fillRect(
        ((i % 18) - 9) * tile,
        reach * scale + row * tile * 0.43,
        tile + 0.5,
        tile * 0.44
      );
    }
  }
  for (let i = Math.min(gate + 2, board.length - 1); i >= gate; i--) {
    const hazard = Number(board[i]);
    const scale = 1 / (1 + (i + 1 - gate - run.progress) * 1.5);
    ctx.save();
    ctx.globalAlpha = i === gate ? 1 : i === gate + 1 ? 0.6 : 0.32;
    ctx.translate(0, reach * scale);
    ctx.scale(lane * scale, depth * scale);
    if (hazard >= 3) bar(ctx, hazard === 4);
    else {
      for (let path = 0; path < 3; path++) {
        ctx.save();
        ctx.translate(path - 1, 0);
        if (path !== hazard) barricade(ctx);
        else {
          face(ctx, mint, [-0.38, 0.01, 0, -0.13, 0.38, 0.01, 0, -0.05]);
          face(ctx, mint, [-0.38, 0.14, 0, 0, 0.38, 0.14, 0, 0.08]);
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

// Draw articulated limbs from the rear. Bending a knee or elbow also shortens
// the visible limb as it moves away from the camera.
function limb(ctx, color, thickness, x, y, bendX, bendY, tipX, tipY) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(bendX, bendY);
  ctx.lineTo(tipX, tipY);
  ctx.strokeStyle = ink;
  ctx.lineWidth = thickness + 4;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.stroke();
}

export function drawRunner(ctx, run, burst, lane, reach, primary, secondary, bank, still) {
  const scale = unit(lane, reach) / 100;
  ctx.scale(scale, scale);
  const cycle = run.progress * 4 * Math.PI;
  const stride = still ? 0 : Math.sin(cycle);
  const rise = Math.min(1, Math.max(0, (run.progress - 0.64) / 0.32));
  const landing = burst ? (1 - burst.age / 0.35) ** 2 : 0;
  const pose = (name) =>
    (run.action === name ? Math.sin((rise * Math.PI) / 2) : 0) +
    (burst?.action === name ? landing : 0);
  const jump = pose('jump');
  const slide = pose('slide');
  const running = 1 - jump - slide;
  const hurt = burst?.event === 'hit' && !still ? landing : 0;
  ctx.fillStyle = '#04031ba6';
  ctx.beginPath();
  ctx.ellipse(0, 3, 30 - 10 * jump, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -49 * jump - Math.abs(stride) * 4 * running);
  ctx.rotate(bank * 0.18 + slide * 0.36 - hurt * 0.18);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Hip and foot positions interpolate into the crouch independently.
  const hip = -40 + slide * 31;
  for (const side of [-1, 1]) {
    const swing = side * stride * running;
    const x = side * (11 + jump * 10 + swing * 3) + slide * 19;
    const y = -3 - Math.max(0, swing) * 20 - jump * 21 - slide * (18 + side * 6);
    limb(ctx, '#453b75', 10, side * 7, hip, x * 0.7, hip + 18 - jump * 11 - slide * 24, x, y);
    ctx.lineWidth = 2;
    face(ctx, paper, [x - 7, y - 4, x + 5, y - 6, x + 7, y + 3, x - 6, y + 4], ink);
    ctx.fillStyle = secondary;
    ctx.fillRect(x - 4, y - 2, 8, 3);
  }
  ctx.translate(0, hip);
  ctx.rotate(slide * 0.41 + stride * 0.08 * running);
  for (const side of [-1, 1]) {
    const swing = side * stride * running;
    const reach = side * (22 + 10 * jump + 6 * swing);
    limb(
      ctx,
      primary,
      8,
      side * 14,
      -28,
      reach,
      -19 + swing * 9,
      reach + side * 6,
      -10 + swing * 17 - jump * 20 + slide * (11 - side * 6)
    );
  }
  ctx.lineWidth = 2.4;
  face(ctx, primary, [-18, -28, -8, -37, 8, -37, 18, -28, 14, 3, -14, 3], ink);
  face(ctx, ink, [-15, -22, 0, -13, 15, -22, 13, -1, -13, -1]);
  face(ctx, secondary, [-15, -26, 0, -18, 15, -26, 15, -20, 0, -11, -15, -20]);
  face(ctx, paper, [0, -17, 4, -13, 0, -7, -4, -13]);
  const tail = -17 + (still ? 0 : 5 * Math.cos(cycle));
  face(
    ctx,
    primary,
    [-10, -33, -27, tail, -45, tail - 3, -33, tail + 7, -16, tail + 4, 4, -30],
    ink
  );
  face(ctx, '#322959', [-15, -46, -8, -56, 7, -56, 15, -46, 13, -34, 0, -29, -13, -34], ink);
  face(ctx, hurt > 0.2 ? pink : secondary, [-14, -43, 0, -39, 14, -43, 14, -38, 0, -34, -14, -38]);
  face(ctx, paper, [-11, -47, -7, -53, 5, -53, -6, -51]);
}
