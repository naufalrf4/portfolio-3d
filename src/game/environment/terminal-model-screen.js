import { asset } from '../../shared/assets.js';
import * as T from 'three';

const ink = '#0a0917';
const paper = '#fff6d9';
const fullTurn = Math.PI * 2;

function path(ctx, points, fill, stroke, width = 4) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function lettering(ctx, text, size, color) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${size}px monospace`;
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
}

function software(ctx, primary, secondary) {
  ctx.rotate(-0.1);
  for (let i = 1; i < 16; i++) {
    const s = 175 * Math.pow(1.1, i);
    ctx.strokeStyle = i % 3 === 0 ? secondary : primary;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2;
    ctx.strokeRect(-s, -s * 0.73, 2 * s, s * 1.46);
  }
  ctx.translate(9, 8);
  lettering(ctx, '</>', 196, secondary);
  ctx.translate(-12, -8);
  lettering(ctx, '</>', 196, primary);
}

function hardware(ctx, primary, secondary) {
  ctx.rotate(-0.23);
  for (let side = 0; side < 4; side++) {
    ctx.rotate(Math.PI / 2);
    for (let n = -5; n <= 5; n++) {
      const y = n * 22;
      const x = 200 + (5 - Math.abs(n)) * 20;
      path(
        ctx,
        [
          [130, y],
          [x, y],
          [x + 95, y * 1.8],
          [600, y * 1.8],
        ],
        null,
        primary
      );
      ctx.fillStyle = secondary;
      ctx.fillRect(147, y - 6, 30, 12);
      ctx.fillRect(x - 6, y - 6, 12, 12);
    }
  }
  ctx.fillStyle = primary;
  ctx.fillRect(-150, -150, 300, 300);
  ctx.fillStyle = ink;
  ctx.fillRect(-139, -139, 278, 278);
  lettering(ctx, 'PCB', 116, paper);
}

function network(ctx, primary, secondary) {
  for (let i = 2; i >= 0; i--) {
    const y = i * 92 - 110;
    path(
      ctx,
      [
        [-208, y],
        [0, y + 82],
        [208, y],
        [208, y + 64],
        [0, y + 146],
        [-208, y + 64],
      ],
      ink,
      primary,
      7
    );
    path(
      ctx,
      [
        [-208, y],
        [0, y - 82],
        [208, y],
        [0, y + 82],
      ],
      primary,
      ink,
      7
    );
    for (let j = 0; j < 5; j++) {
      ctx.fillStyle = secondary;
      ctx.fillRect(-180 + 24 * j, y + 36 + 9.4 * j, 13, 14);
    }
  }
}

function neural(ctx, primary, secondary) {
  const nodes = [];
  for (let i = 0; i < 16; i++) {
    const angle = (fullTurn * i) / 16;
    nodes.push([302 * Math.cos(angle), 208 * Math.sin(angle)]);
  }
  nodes.forEach((node, i) => {
    for (const distance of [1, 3, 6]) {
      path(ctx, [node, nodes[(i + distance) % nodes.length]], null, i % 2 ? primary : secondary, 3);
    }
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.arc(...node, 10, 0, fullTurn);
    ctx.fill();
  });
  ctx.fillStyle = ink;
  ctx.fillRect(-110, -75, 220, 150);
  lettering(ctx, 'AI', 146, primary);
}

function creative(ctx, primary, secondary) {
  for (let i = 0; i < 32; i++) {
    ctx.rotate(fullTurn / 32);
    path(
      ctx,
      [
        [0, 45],
        [78, 135],
        [84, 286],
        [37, 146],
      ],
      i % 2 ? primary : secondary,
      ink,
      5
    );
  }
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(0, 0, 111, 0, fullTurn);
  ctx.fill();
  lettering(ctx, 'RGB', 84, paper);
}

function shortcut(ctx, x, name, primary, secondary) {
  ctx.save();
  ctx.translate(x, 420);
  ctx.lineJoin = 'miter';
  ctx.fillStyle = ink;
  ctx.fillRect(-53, -21, 109, 66);
  if (name === 'Work') {
    path(
      ctx,
      [
        [-52, -35],
        [-8, -35],
        [3, -22],
        [49, -22],
        [49, 30],
        [-52, 30],
      ],
      '#ffb329',
      ink,
      7
    );
    path(
      ctx,
      [
        [-46, -7],
        [56, -7],
        [46, 35],
        [-53, 35],
      ],
      '#ffe789',
      ink,
      7
    );
  } else if (name === 'Play') {
    path(
      ctx,
      [
        [-50, -34],
        [50, -34],
        [50, 35],
        [-50, 35],
      ],
      primary,
      ink,
      7
    );
    path(
      ctx,
      [
        [-13, -22],
        [24, 0],
        [-13, 22],
      ],
      ink
    );
  } else {
    path(
      ctx,
      [
        [-42, -38],
        [39, -38],
        [39, 19],
        [20, 37],
        [-42, 37],
      ],
      secondary,
      ink,
      7
    );
    ctx.fillStyle = ink;
    for (let i = 0; i < 3; i++) ctx.fillRect(-27, -18 + i * 14, i === 2 ? 31 : 50, 6);
  }
  ctx.translate(0, 78);
  ctx.fillStyle = ink;
  ctx.fillRect(-70, -24, 140, 45);
  lettering(ctx, name, 36, paper);
  ctx.restore();
}

function desktop(ctx, avatar, program, primary, secondary) {
  ctx.fillStyle = '#231144';
  ctx.fillRect(0, 0, 768, 576);
  // Continuous perspective lines give the icons a horizon, even from across the loft.
  ctx.strokeStyle = '#6d4db0';
  ctx.lineWidth = 3;
  for (let x = -13; x <= 13; x++) {
    path(
      ctx,
      [
        [384, 170],
        [384 + x * 138, 580],
      ],
      null,
      '#714cac',
      3
    );
  }
  for (let y = 280; y < 576; y += (y - 211) * 0.245) ctx.strokeRect(0, y, 768, 1);
  for (let i = 0; i < 48; i++) {
    const x = 18 + ((i * 107) % 729),
      y = 47 + ((i * 71) % 182);
    ctx.fillStyle = i % 2 ? secondary : paper;
    ctx.fillRect(x, y, 5, 5);
    if (i % 5 === 0) {
      ctx.fillRect(x - 5, y, 15, 5);
      ctx.fillRect(x, y - 5, 5, 15);
    }
  }
  // Keep the desktop and personal portrait recognizable as roles change.
  if (program) {
    ctx.save();
    ctx.translate(384, 191);
    ctx.scale(1.4, 0.67);
    ctx.globalAlpha = 0.72;
    program(ctx, primary, secondary);
    ctx.restore();
  }
  ctx.fillStyle = ink;
  ctx.fillRect(211, 56, 364, 297);
  ctx.fillStyle = paper;
  ctx.fillRect(204, 47, 352, 290);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8;
  ctx.strokeRect(204, 47, 352, 290);
  ctx.fillStyle = primary;
  ctx.fillRect(208, 51, 344, 40);
  ctx.fillStyle = ink;
  ctx.fillRect(204, 91, 352, 6);
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('~/nau', 224, 73);
  for (let i = 0; i < 3; i++) ctx.fillRect(475 + i * 24, 64, 14, 14);
  ctx.fillRect(296, 108, 168, 168);
  if (avatar.complete && avatar.naturalWidth) {
    ctx.drawImage(avatar, 302, 114, 156, 156);
  } else {
    ctx.save();
    ctx.translate(380, 192);
    lettering(ctx, '>_', 72, secondary);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(380, 305);
  lettering(ctx, 'nauatdev', 39, ink);
  ctx.restore();
  shortcut(ctx, 181, 'Work', primary, secondary);
  shortcut(ctx, 384, 'Play', primary, secondary);
  shortcut(ctx, 587, 'Notes', primary, secondary);
}

// The screen texture is repainted only when its program changes or the avatar decodes.
export function createDisplay(compact, invalidate) {
  const canvas = document.createElement('canvas');
  canvas.width = compact ? 512 : 768;
  canvas.height = canvas.width * 0.75;
  const ctx = canvas.getContext('2d');
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const avatar = new Image();
  avatar.decoding = 'async';
  const programs = [null, software, hardware, network, neural, creative];
  let current = 0;
  let palette = ['#ff493e', '#6efff6'];

  function paint() {
    ctx.save();
    ctx.scale(canvas.width / 768, canvas.height / 576);
    desktop(ctx, avatar, programs[current], ...palette);
    const shade = ctx.createRadialGradient(382, 260, 190, 384, 288, 466);
    shade.addColorStop(0, 'rgba(6,12,24,0)');
    shade.addColorStop(1, 'rgba(3,6,19,.6)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 768, 576);
    ctx.fillStyle = 'rgba(3,7,19,.25)';
    for (let y = 0; y < 576; y += 5) ctx.fillRect(0, y, 768, 1.5);
    ctx.restore();
    texture.needsUpdate = true;
  }

  avatar.onload = () => {
    paint();
    invalidate();
  };
  avatar.src = asset('portrait.webp');
  return {
    texture,
    shortcut({ x, y }) {
      if (y > 0.38) return '/about';
      return x < 0.37 ? '/projects' : x > 0.63 ? '/publications' : '/playground';
    },
    select(index, primary, secondary) {
      current = index;
      palette = [primary, secondary];
      paint();
    },
    dispose() {
      avatar.onload = null;
      avatar.removeAttribute('src');
      texture.dispose();
    },
  };
}
