import * as T from 'three';
import { assembly, createTerminal } from './terminal-model.js';
import { outsideStudio, studioExterior } from './room-exterior.js';
import { studioSets } from './studio-sets.js';

const halfPi = Math.PI / 2;
const ink = '#141121';
const cream = '#fff2cf';
const red = '#fe533e';
const blue = '#63e7e3';

// The small, original screenprints are local textures. No external image fetches.
function print(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function studioSign(ctx) {
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = blue;
  ctx.font = 'italic 900 74px sans-serif';
  ctx.fillText('~/', 18, 70);
  ctx.fillStyle = cream;
  ctx.fillText('nau', 76, 70);
  ctx.fillStyle = red;
  ctx.fillRect(239, 17, 5, 62);
  ctx.fillStyle = cream;
  ctx.font = 'bold 53px monospace';
  ctx.fillText('STUDIO', 276, 67);
}

function woodGrain(ctx) {
  ctx.fillStyle = '#aa613e';
  ctx.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 90; i++) {
    ctx.beginPath();
    ctx.strokeStyle = i % 4 === 0 ? '#43152959' : '#ffc26945';
    ctx.lineWidth = i % 4 === 0 ? 1.8 : 0.8;
    const y = (i * 67) % 128;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(183, y + 9 * Math.cos(i), 316, y - 8 * Math.sin(i), 512, y);
    ctx.stroke();
  }
}

function pegboard(ctx) {
  ctx.fillStyle = '#a05f3f';
  ctx.fillRect(0, 0, 512, 256);
  for (let x = 8; x < 512; x += 16)
    for (let y = 8; y < 256; y += 16) {
      ctx.fillStyle = '#ffc38b';
      ctx.fillRect(x - 2, y - 1, 5, 5);
      ctx.fillStyle = ink;
      ctx.fillRect(x - 2, y - 2, 5, 5);
    }
}

function skyline(ctx) {
  ctx.fillStyle = cream;
  ctx.fillRect(0, 0, 384, 512);
  ctx.fillStyle = ink;
  ctx.fillRect(12, 12, 360, 488);
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.arc(196, 194, 145, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  for (let i = 0; i < 15; i++) {
    ctx.lineWidth = 1 + i * 0.45;
    ctx.beginPath();
    ctx.moveTo(3, 163 + i * 13);
    ctx.lineTo(380, 148 + i * 13);
    ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const y = 140 + Math.abs(Math.sin(i * 2.31)) * 162;
    ctx.fillStyle = ink;
    ctx.fillRect(20 + 25 * i, y, 28, 408 - y);
    ctx.fillStyle = blue;
    ctx.fillRect(20 + 25 * i, y, 3, 408 - y);
    for (let line = 0; line < 5; line++) ctx.fillRect(28 + 25 * i, y + 8 + line * 12, 8, 4);
  }
  ctx.save();
  ctx.translate(20, 458);
  ctx.rotate(-0.065);
  ctx.fillStyle = cream;
  ctx.font = '86px Cover, sans-serif';
  ctx.fillText('NIGHT SHIFT', 0, 0, 340);
  ctx.restore();
}

function sketch(ctx) {
  ctx.fillStyle = cream;
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#34618c';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 53, 182, 177);
  ctx.strokeRect(46, 64, 119, 110);
  for (let i = 0; i < 4; i++) {
    ctx.strokeRect(176, 73 + 27 * i, 27, 15);
    ctx.strokeRect(49 + 37 * i, 193, 26, 19);
  }
  ctx.fillStyle = red;
  ctx.font = 'bold 22px monospace';
  ctx.fillText('CRT / V.01', 35, 275);
}

function notebookPage(ctx) {
  ctx.fillStyle = cream;
  ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = '#7fa7bd';
  for (let y = 28; y < 320; y += 17) ctx.fillRect(0, y, 256, 1);
  ctx.fillStyle = red;
  ctx.fillRect(38, 0, 2, 320);
  ctx.save();
  ctx.transform(0.72, -0.08, 0.07, 0.63, 56, 42);
  sketch(ctx);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    const y = 250 + i * 17;
    ctx.moveTo(52, y);
    ctx.bezierCurveTo(77, y - 19, 111, y + 17, 147, y - 4);
    ctx.lineTo(220 - i * 17, y);
    ctx.stroke();
  }
}

// A single atlas keeps the six curled note faces in one draw call.
function noteSheets(ctx) {
  const sheets = [
    ['#ffe566', 'SKETCH', '→ build'],
    ['#ff8f84', 'ESP32', '+ MQTT'],
    [blue, 'WHAT', 'IF?'],
    [cream, 'DAILY', 'DRAFT'],
    ['#bea4ff', 'PLAY', '↗'],
    ['#b9fb75', 'TEST', '↻'],
  ];
  for (const [i, [color, heading, detail]] of sheets.entries()) {
    ctx.save();
    ctx.translate((i % 3) * 256, Math.floor(i / 3) * 256);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = ink;
    ctx.font = 'bold italic 47px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(heading, 128, 100);
    ctx.font = i >= 4 ? 'bold 77px monospace' : 'bold 43px monospace';
    ctx.fillText(detail, 122, 170);
    ctx.fillStyle = i === 1 ? ink : red;
    ctx.translate(36, 207);
    ctx.rotate(-0.064);
    ctx.fillRect(0, 0, 177, 6);
    ctx.fillRect(66, 12, 112, 4);
    ctx.restore();
  }
}

function corkboard(rear, m, center) {
  const panel = assembly(rear.group);
  panel.group.name = 'Pinned notes';
  panel.group.position.copy(center);
  panel.box(m.ink, [2.019, 1.313, 0.082], [0, 0, -0.105], 0.028);
  panel.box(m.wood, [1.934, 1.23, 0.067], [0, 0, -0.061], 0.018);
  // The return-facing copy hangs on the far side of the sliding glass track.
  panel.add(m.sheets, new T.PlaneGeometry(1.87, 1.16), [0, 0, -0.224], [0, Math.PI, 0]);
  for (const x of [-0.72, 0.72]) {
    rear.cable(m.ink, 0.014, [
      [center.x + x, center.y + 0.58, center.z - 0.11],
      [center.x + x, 3.5, -4.5],
      [center.x + x, 4.08, -4.66],
    ]);
  }
  for (let i = 0; i < 6; i++) {
    const col = i % 3,
      row = Math.floor(i / 3);
    const x = (col - 1) * 0.604,
      y = (0.5 - row) * 0.547;
    const face = new T.PlaneGeometry(0.512, 0.46, 1, 6);
    const { position, uv } = face.attributes;
    for (let v = 0; v < position.count; v++) {
      const u = uv.getX(v),
        t = uv.getY(v);
      position.setZ(v, 0.055 * (1 - t) ** 3);
      uv.setXY(v, (col + 0.025 + 0.95 * u) / 3, (1 - row + 0.025 + 0.95 * t) / 2);
    }
    face.computeVertexNormals();
    panel.add(m.sheets, face, [x, y, -0.009], [0, 0, 0.11 * Math.sin(i * 2.72 + 0.5)]);
    panel.disc(m.ink, 0.041, 0.018, [x, y + 0.171, 0.014]);
    panel.add(i % 2 ? m.mustard : m.accent, new T.SphereGeometry(0.037, 7, 5), [
      x,
      y + 0.173,
      0.04,
    ]);
  }
  panel.build();
  return panel.group;
}

function textile(ctx) {
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = i % 2 ? cream : red;
    ctx.lineWidth = 3;
    ctx.strokeRect(5 + i * 5, 5 + i * 5, 502 - i * 10, 246 - i * 10);
  }
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.translate(52 + i * 37, 128);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i % 2 ? blue : red;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.restore();
    ctx.fillStyle = cream;
    ctx.fillRect(50 + i * 37, 44, 4, 44);
    ctx.fillRect(50 + i * 37, 168, 4, 44);
  }
}

function loftFrame(rear, left, right, front, ceiling, m) {
  const { steel, ink, wood, led, accent, paint } = m;
  // Two sliding glass leaves seal the central bay until the walking network opens.
  const doors = [-1, 1].map((side) => {
    for (const [finish, w, h, d, y, z] of [
      [paint, 4.05, 0.84, 0.2, 0.42, -4.71],
      [steel, 4.05, 0.085, 0.32, 0.86, -4.65],
      [led, 3.75, 0.024, 0.04, 0.78, -4.58],
    ])
      rear.box(finish, [w, h, d], [side * (1.45 + w / 2), y, z]);
    rear.add(m.glass, new T.PlaneGeometry(3.925, 3.04), [side * 3.4125, 2.36, -4.68]);
    const door = assembly(rear.group, false, true);
    const x = side * 0.725;
    door.add(m.glass, new T.PlaneGeometry(1.45, 2.195), [x, 1.94, -4.49]);
    door.build();
    return door.group;
  });
  rear.box(ink, [11, 0.46, 0.31], [0, 3.98, -4.73]);
  rear.box(led, [3.41, 0.02, 0.045], [0, 3.73, -4.6]);
  rear.box(ink, [10.8, 0.07, 0.09], [0, 3.24, -4.73]);
  rear.box(ink, [10.8, 0.04, 0.09], [0, 3.05, -4.73]);
  for (const x of [-1, 1]) {
    rear.box(ink, [0.046, 3.1, 0.064], [x * 1.45, 2.3, -4.73]);
    rear.box(accent, [0.125, 0.27, 0.094], [x * 1.45, 3.14, -4.69]);
  }

  ceiling.box(paint, [11, 0.18, 8.95], [0, 4.19, -0.35]);
  front.box(paint, [11, 4.2, 0.16], [0, 2.1, 4.12]);
  front.box(steel, [2.44, 3.44, 0.18], [0, 1.72, 3.96]);
  for (const side of [-1, 1]) {
    front.box(ink, [1.08, 3.26, 0.17], [side * 0.554, 1.63, 3.84]);
    front.box(accent, [0.89, 1.55, 0.18], [side * 0.56, 2.06, 3.78]);
    front.box(led, [0.036, 2.81, 0.06], [side * 1.18, 1.42, 3.79]);
    front.box(ink, [4, 0.17, 0.14], [side * 3.4, 1.09, 3.98]);
    front.box(led, [3.82, 0.035, 0.075], [side * 3.45, 1.14, 3.89]);
    ceiling.box(ink, [0.18, 0.17, 8.85], [side * 3.12, 4.045, -0.35]);
    ceiling.box(led, [0.057, 0.03, 6.5], [side * 3.12, 3.949, -0.14]);
  }
  for (const side of [-1, 1]) {
    const wall = side < 0 ? left : right;
    for (const x of [side * 1.86, side * 5.4]) {
      rear.box(ink, [0.205, 4.26, 0.25], [x, 2.13, -4.73]);
      rear.box(steel, [0.105, 4.15, 0.028], [x, 2.075, -4.59]);
      rear.box(ink, [0.36, 0.24, 0.35], [x, 0.12, -4.73]);
      rear.box(led, [0.028, 1.47, 0.039], [x - 0.075 * side, 1.17, -4.57]);
    }
    rear.box(ink, [3.57, 0.09, 0.1], [side * 3.63, 1.0, -4.73]);
    rear.box(wood, [3.57, 0.075, 0.14], [side * 3.63, 1.079, -4.73]);
    rear.box(ink, [3.57, 0.08, 0.12], [side * 3.63, 0.14, -4.73]);
    for (let i = 0; i < 10; i++)
      rear.box(steel, [0.025, 0.79, 0.025], [(2.12 + 0.33 * i) * side, 0.55, -4.73]);
    rear.box(steel, [1.5, 0.14, 0.16], [side * 4.88, 3.59, -4.74], 0, [0, 0, side * 0.73]);
    rear.box(accent, [0.24, 0.46, 0.287], [side * 1.86, 3.48, -4.73]);
    rear.box(ink, [3.72, 0.2, 0.29], [side * 3.63, 4.14, -4.73]);
    rear.box(steel, [3.7, 0.052, 0.077], [side * 3.63, 3.96, -4.6]);
    const wire = [];
    for (let i = 0; i <= 10; i++) {
      const x = side * (1.88 + i * 0.35);
      const y = 3.98 - 0.57 * Math.sin((Math.PI * i) / 10);
      wire.push([x, y, -4.44]);
      if (i % 2) {
        rear.box(ink, [0.062, 0.095, 0.062], [x, y - 0.045, -4.44]);
        rear.add(m.warm, new T.SphereGeometry(0.059, 8, 6), [x, y - 0.114, -4.44]);
      }
    }
    rear.cable(ink, 0.013, wire);

    wall.box(paint, [0.17, 4.14, 8.92], [side * 5.48, 2.07, -0.33]);
    wall.box(steel, [0.19, 4.08, 0.25], [side * 5.37, 2.04, 3.78]);
    for (let y = 0; y < 4; y++)
      wall.box(ink, [0.18, 0.06, 2.28], [side * 5.35, 0.68 + y * 0.81, 2.86]);
    wall.box(led, [0.044, 2.55, 0.053], [side * 5.23, 2.16, 3.71]);
    wall.box(wood, [0.09, 0.22, 6.47], [side * 5.35, 0.11, -1.4]);
    for (const z of [-3.71, -1.51, 1.78]) {
      wall.box(ink, [0.19, 4.1, 0.16], [side * 5.35, 2.05, z]);
      wall.box(steel, [0.03, 4.05, 0.074], [side * 5.246, 2.025, z]);
    }
    for (const y of [1.01, 3.97]) wall.box(ink, [0.19, 0.125, 6.48], [side * 5.365, y, -1.4]);
    wall.box(led, [0.035, 0.03, 6.38], [side * 5.24, 3.83, -1.405]);
    const string = [];
    for (let i = 0; i <= 14; i++) {
      const z = -4.44 + i * 0.435;
      const y = 3.85 - 0.49 * Math.abs(Math.sin((Math.PI * i) / 7));
      string.push([side * 5.12, y, z]);
      if (i % 2) {
        wall.box(ink, [0.045, 0.08, 0.045], [side * 5.12, y - 0.035, z]);
        wall.add(i % 3 ? m.warm : led, new T.SphereGeometry(0.055, 7, 5), [
          side * 5.12,
          y - 0.113,
          z,
        ]);
      }
    }
    wall.cable(ink, 0.013, string);
  }
  return doors;
}

function workbench(desk, wall, m) {
  const { ink, steel, wood, accent, paint, paper, led, warm, board } = m;
  desk.box(wood, [3.59, 0.128, 2.33], [-3.545, 0.806, -1.587], 0.036);
  desk.box(ink, [3.51, 0.15, 2.18], [-3.55, 0.678, -1.62]);
  desk.box(led, [3.27, 0.022, 0.024], [-3.54, 0.717, -0.518]);
  for (const x of [-5.09, -2.02]) {
    for (const z of [-2.46, -0.69]) desk.box(ink, [0.105, 0.714, 0.105], [x, 0.357, z]);
    desk.box(steel, [0.109, 0.069, 1.8], [x, 0.145, -1.58]);
  }
  // Pegboard tool rail and paper prototype, mounted above the outside edge of the desk.
  wall.box(ink, [0.115, 1.74, 3.28], [-5.18, 2.04, -1.81], 0.042);
  wall.add(m.pegs, new T.PlaneGeometry(3.18, 1.64), [-5.116, 2.04, -1.81], [0, halfPi, 0]);
  for (let i = 0; i < 5; i++) {
    const z = -2.9 + i * 0.216;
    wall.disc(steel, 0.023, 0.572, [-5.03, 2.27, z], origin);
    wall.box(i % 2 ? ink : accent, [0.091, 0.306, 0.12], [-5.03, 2.5, z], 0.035);
    wall.box(steel, [0.155, 0.045, 0.122], [-5.056, 2.37, z]);
  }
  wall.add(m.plan, new T.PlaneGeometry(0.72, 0.88), [-5.105, 2.12, -1.29], [0, halfPi, -0.095]);
  wall.box(m.mustard, [0.016, 0.073, 0.265], [-5.09, 2.54, -1.26]);
  wall.add(ink, new T.TorusGeometry(0.169, 0.038, 6, 25), [-5.045, 2.32, -0.638], [0, halfPi, 0]);
  wall.box(steel, [0.18, 0.07, 1.1], [-5.02, 1.67, -2.41]);
  for (let i = 0; i < 4; i++)
    wall.disc(i % 2 ? m.mustard : accent, 0.083, 0.158, [-5.017, 1.78, -2.838 + i * 0.257], origin);
  // Desk lamp with two pivots and an enamel shade.
  desk.disc(ink, 0.221, 0.075, [-4.91, 0.91, -2.13], origin);
  desk.cable(steel, 0.032, [
    [-4.91, 0.93, -2.13],
    [-5.0, 1.66, -2.16],
    [-4.94, 2.32, -2.17],
  ]);
  desk.cable(steel, 0.035, [
    [-4.94, 2.32, -2.17],
    [-4.7, 2.64, -2.14],
    [-4.41, 2.76, -2.12],
  ]);
  for (const p of [
    [-4.94, 2.32, -2.17],
    [-4.41, 2.76, -2.12],
  ])
    desk.disc(accent, 0.085, 0.115, p);
  desk.add(
    accent,
    new T.CylinderGeometry(0.104, 0.284, 0.255, 18),
    [-4.37, 2.635, -2.12],
    [0, 0, 0.34]
  );
  desk.disc(warm, 0.252, 0.026, [-4.324, 2.507, -2.12], [0, 0, 0.34]);
  // A half-populated board with header pins, processor and probes.
  desk.box(board, [0.55, 0.049, 0.535], [-2.16, 0.907, -0.94], 0.016);
  for (const x of [-2.388, -1.94])
    for (let i = 0; i < 8; i++)
      desk.box(m.mustard, [0.026, 0.064, 0.022], [x, 0.958, -1.11 + i * 0.05]);
  desk.box(ink, [0.23, 0.065, 0.2], [-2.16, 0.964, -0.97]);
  desk.box(led, [0.044, 0.044, 0.062], [-2.204, 0.961, -0.76]);
  desk.cable(accent, 0.014, [
    [-2.36, 0.97, -0.817],
    [-2.43, 1.17, -1.09],
    [-2.08, 1.22, -1.17],
    [-1.93, 0.979, -1.11],
  ]);
  desk.cable(ink, 0.014, [
    [-2.36, 0.97, -0.96],
    [-2.24, 1.08, -0.97],
    [-2.06, 1.13, -0.964],
    [-1.93, 0.979, -0.83],
  ]);
  // An exposed coil binding, loose graph paper and a red pencil beside the prototype.
  desk.box(paper, [0.465, 0.007, 0.543], [-2.155, 0.875, -1.88], 0, [0, -0.23, 0]);
  desk.box(accent, [0.498, 0.012, 0.65], [-2.1, 0.889, -1.77], 0.005);
  desk.box(paper, [0.481, 0.029, 0.639], [-2.1, 0.91, -1.77], 0.009);
  desk.add(m.page, new T.PlaneGeometry(0.478, 0.635), [-2.1, 0.926, -1.77], [-halfPi, 0, 0]);
  for (let i = 0; i < 9; i++)
    desk.add(steel, new T.TorusGeometry(0.034, 0.006, 4, 10), [-2.33, 0.922, -2.044 + i * 0.068]);
  desk.disc(accent, 0.014, 0.397, [-1.979, 0.942, -1.74], [halfPi, 0, 0.37]);
  desk.add(wood, new T.ConeGeometry(0.014, 0.053, 7), [-2.06, 0.942, -1.53], [halfPi, 0, 0.37]);
  desk.disc(steel, 0.015, 0.046, [-1.914, 0.942, -1.908], [halfPi, 0, 0.37]);
  for (let i = 0; i < 3; i++)
    desk.box(
      [accent, paper, paint][i],
      [0.52, 0.087, 0.66],
      [-4.838, 0.921 + i * 0.097, -1.065],
      0.013,
      [0, -0.1 + i * 0.17, 0]
    );
  // Four low legs and a circular footrest leave the chair's silhouette open.
  for (const x of [-3.71, -3.14])
    for (const z of [0.0, 0.53]) desk.box(steel, [0.052, 0.47, 0.052], [x, 0.235, z]);
  desk.add(ink, new T.TorusGeometry(0.376, 0.037, 7, 24), [-3.425, 0.18, 0.265], [halfPi, 0, 0]);
  desk.disc(ink, 0.491, 0.113, [-3.425, 0.517, 0.265], origin);
  desk.disc(accent, 0.471, 0.079, [-3.425, 0.6, 0.265], origin);
  desk.cable(ink, 0.021, [
    [-4.89, 0.81, -2.5],
    [-4.58, 0.31, -2.41],
    [-4.34, 0.225, -2.54],
    [-3.81, 0.53, -2.49],
    [-3.02, 0.797, -2.49],
  ]);
  desk.cable(accent, 0.016, [
    [-3.67, 0.79, -2.31],
    [-3.04, 0.25, -2.48],
    [-2.52, 0.345, -2.42],
    [-2.05, 0.77, -2.47],
  ]);
}

const origin = [0, 0, 0];

function skateboard(parent, m) {
  const deck = assembly(parent);
  deck.group.position.set(-4.99, 0.765, 0.94);
  deck.group.rotation.set(-0.19, 1.1, 0, 'YXZ');
  const face = new T.Shape();
  face.moveTo(-0.226, -0.535);
  face.lineTo(-0.226, 0.535);
  face.absarc(0, 0.535, 0.226, Math.PI, 0, true);
  face.lineTo(0.226, -0.535);
  face.absarc(0, -0.535, 0.226, 0, Math.PI, true);
  deck.add(
    m.accent,
    new T.ExtrudeGeometry(face, {
      depth: 0.041,
      bevelSize: 0.008,
      bevelThickness: 0.007,
      bevelSegments: 1,
      curveSegments: 8,
    })
  );
  for (const sign of [-1, 1]) {
    deck.box(m.ink, [0.17, 0.193, 0.04], [0, sign * 0.443, 0.063]);
    deck.box(m.steel, [0.31, 0.07, 0.102], [0, sign * 0.443, 0.125], 0.025);
    for (const side of [-1, 1]) {
      deck.disc(m.paper, 0.077, 0.087, [side * 0.178, sign * 0.443, 0.138], [0, 0, halfPi]);
      deck.disc(m.ink, 0.032, 0.019, [side * 0.221, sign * 0.443, 0.138], [0, 0, halfPi]);
    }
  }
  for (let i = -1; i <= 1; i++)
    deck.box(m.paper, [0.364, 0.064, 0.01], [0, i * 0.109, 0.052], 0, [0, 0, -0.465]);
  deck.build();
}

function sleepingArea(furniture, wall, m) {
  const { ink, steel, wood, accent, paint, paper, warm, mustard } = m;
  furniture.box(ink, [2.66, 0.32, 3.76], [3.987, 0.19, -2.673], 0.064);
  furniture.box(wood, [2.73, 0.157, 3.82], [3.987, 0.358, -2.673], 0.048);
  furniture.box(paper, [2.614, 0.33, 3.727], [3.987, 0.593, -2.673], 0.145);
  furniture.box(wood, [2.7, 1.22, 0.126], [3.987, 0.658, -4.534], 0.039);
  for (const x of [3.38, 4.59]) {
    furniture.box(paper, [1.099, 0.261, 0.686], [x, 0.895, -4.01], 0.128, [
      0.19,
      (x - 4) * 0.11,
      0,
    ]);
    furniture.box(paint, [0.05, 0.274, 0.688], [x + 0.311, 0.901, -4.013], 0.024, [
      0.19,
      (x - 4) * 0.11,
      0,
    ]);
  }
  furniture.box(m.fabric, [2.684, 0.293, 2.772], [3.99, 0.772, -2.145], 0.144);
  furniture.box(accent, [2.718, 0.246, 0.373], [3.99, 0.88, -3.322], 0.115);
  for (let i = 0; i < 3; i++)
    furniture.box(
      i === 1 ? paper : accent,
      [2.696, 0.294, 0.065],
      [3.99, 0.778, -1.23 + i * 0.112],
      0.031
    );
  furniture.box(wood, [0.74, 0.686, 0.905], [2.22, 0.358, -4.018], 0.039);
  for (let i = 0; i < 2; i++) {
    furniture.box(ink, [0.637, 0.246, 0.041], [2.22, 0.218 + i * 0.291, -3.55]);
    furniture.box(mustard, [0.172, 0.033, 0.034], [2.22, 0.218 + i * 0.291, -3.523]);
  }
  furniture.disc(ink, 0.168, 0.041, [2.22, 0.725, -4.07], origin);
  furniture.disc(steel, 0.031, 0.408, [2.22, 0.947, -4.07], origin);
  furniture.add(warm, new T.CylinderGeometry(0.166, 0.269, 0.36, 14), [2.22, 1.211, -4.07]);
  furniture.add(
    m.rug,
    new T.PlaneGeometry(2.846, 1.429),
    [3.1, 0.007, 0.216],
    [-halfPi, 0.0, -0.086]
  );
  // The print and open shelf are on the side wall, keeping the rear view of the city clear.
  wall.box(ink, [0.118, 1.984, 1.53], [5.18, 2.39, -2.713]);
  wall.add(m.poster, new T.PlaneGeometry(1.449, 1.912), [5.108, 2.39, -2.713], [0, -halfPi, 0]);
  for (const z of [-0.493, 1.731]) wall.box(ink, [0.74, 2.792, 0.065], [5.028, 1.396, z]);
  for (const y of [0.094, 0.754, 1.417, 2.079, 2.742])
    wall.box(wood, [0.758, 0.066, 2.203], [5.024, y, 0.62]);
  const bookColors = [accent, paper, mustard, m.board, ink];
  for (let shelf = 0; shelf < 4; shelf++) {
    for (let i = 0; i < 9; i++) {
      const h = 0.333 + ((shelf * 23 + i * 3) % 5) * 0.044,
        z = -0.295 + i * 0.145;
      const y = 0.132 + shelf * 0.662;
      wall.box(bookColors[(i + shelf) % 5], [0.455, h, 0.132], [4.942, y + h * 0.5, z]);
      wall.box(i % 5 === 1 ? ink : paper, [0.014, 0.029, 0.114], [4.709, y + 0.13, z]);
    }
    wall.box(paint, [0.577, 0.37, 0.61], [5.0, 0.318 + shelf * 0.662, 1.292], 0.037);
    wall.box(steel, [0.02, 0.088, 0.23], [4.706, 0.347 + shelf * 0.662, 1.292]);
  }
}

export function createRoom({ invalidate, compact }) {
  const root = new T.Group();
  root.name = 'Neon Heights studio';
  const exterior = studioExterior();
  const interior = new T.Group();
  interior.name = 'Studio interior';
  root.add(exterior.shell, interior);
  const material = (color, roughness = 0.73, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const inked = (map) => material(0xffffff, 0.76, 0, { map });
  const m = {
    sign: new T.MeshBasicMaterial({ map: print(512, 96, studioSign) }),
    glass: material(0x6b9de0, 0.32, 0.28, {
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
    ink: material(0x171321, 0.58, 0.28),
    paint: material(0x393050, 0.94),
    fabric: material(0x474073, 0.86),
    paper: material(0xffedce, 0.86),
    steel: material(0x798296, 0.39, 0.76),
    board: material(0x137163, 0.58, 0.14),
    mustard: material(0xffbb32, 0.56, 0.28),
    wood: inked(print(512, 128, woodGrain)),
    accent: material(0xff483a, 0.39, 0.22),
    led: material(0xbfffff, 0.31, 0.04, { emissive: 0x6efff6, emissiveIntensity: 1.22 }),
    warm: material(0xffedb8, 0.49, 0, { emissive: 0xffab3c, emissiveIntensity: 1.2 }),
    pegs: inked(print(512, 256, pegboard)),
    plan: inked(print(256, 320, sketch)),
    page: inked(print(256, 320, notebookPage)),
    sheets: inked(print(768, 512, noteSheets)),
    poster: inked(print(384, 512, skyline)),
    rug: inked(print(512, 256, textile)),
  };
  const signs = assembly(exterior.shell);
  for (const side of [-1, 1])
    signs.add(
      m.sign,
      new T.PlaneGeometry(2.59, 0.486),
      [side * 5.84, 2.01, -0.38],
      [0, side * halfPi, 0]
    );
  signs.add(m.sign, new T.PlaneGeometry(2.76, 0.518), [0, 4.14, -5], [0, Math.PI, 0]);
  signs.build();
  const rear = assembly(interior),
    left = assembly(interior),
    right = assembly(interior),
    front = assembly(interior),
    ceiling = assembly(interior),
    furniture = assembly(interior, false, compact),
    sleeping = assembly(interior, false, compact);
  const doors = loftFrame(rear, left, right, front, ceiling, m);
  let opening = 0;
  const noteCenter = new T.Vector3(3.1, 2.23, -4.35);
  const notes = corkboard(rear, m, noteCenter);
  workbench(furniture, left, m);
  skateboard(left.group, m);
  sleepingArea(sleeping, right, m);
  for (const section of [rear, left, right, front, ceiling, furniture, sleeping]) section.build();
  const studio = studioSets(rear.group, doors, sleeping.group, m, compact);
  studio.setRole(0);
  const machine = createTerminal({ invalidate, compact });
  const terminal = machine.root;
  terminal.scale.setScalar(0.48);
  terminal.rotation.y = 0.37;
  terminal.position.set(-3.4, 0.87, -1.65);
  interior.add(terminal);
  return {
    root,
    terminal,
    notes,
    noteCenter,
    shortcut: machine.shortcut,
    // World-space [minX,maxX,minZ,maxZ]. The character controller adds its own radius.
    obstacles: [
      [-5.4, -1.75, -2.85, -0.42],
      [-4, -2.84, -0.42, 0.88],
      [2.64, 5.36, -4.65, -0.73],
      [1.85, 2.64, -4.56, -3.47],
      [4.56, 5.5, -0.55, 1.82],
      [-5.45, -4.52, 0.41, 1.48],
      [-5.5, -1.78, -4.82, -4.56],
      [1.78, 5.5, -4.82, -4.56],
    ],
    updateVisibility(eye, pilot) {
      const outside = outsideStudio(eye, pilot);
      exterior.shell.visible = outside;
      // Only the north windows give a close view of furniture from outdoors.
      // Other views need only the shell and its signs, without a mirror.
      interior.visible = !outside || (eye.z < -5 && eye.y < 8 && eye.x ** 2 + eye.z ** 2 < 400);
      front.group.visible = outside || eye.z < 3.68;
      ceiling.group.visible = outside || eye.y < 3.88;
      left.group.visible = outside || eye.x > -5.1;
      right.group.visible = outside || eye.x < 4.72;
      const crossingFrame = pilot.z < -4.48 && (pilot.y > 0 || eye.y >= 3.05);
      rear.group.visible = outside || (eye.z > -4.48 && !crossingFrame);
      return !outside;
    },
    setRole(role) {
      studio.setRole(role.id);
      root.name = role.city + ' studio';
      exterior.setRole(role);
      m.accent.color.set(role.primary);
      m.led.emissive.set(role.secondary);
      machine.setRole(role);
    },
    update(seconds, pulse, inspect = 0, open = false, dt = 1 / 60, reduced = false) {
      if (!interior.visible) {
        opening = Number(open);
        return;
      }
      const amount = reduced ? 1 : Math.min(1, dt * 1.92);
      opening = T.MathUtils.clamp(opening + (open ? amount : -amount), 0, 1);
      const distance = 1.55 * T.MathUtils.smoothstep(opening, 0, 1);
      doors[0].position.x = -distance;
      doors[1].position.x = distance;
      m.led.emissiveIntensity = 1.22 + 0.52 * pulse;
      machine.update(seconds, pulse, inspect);
    },
    dispose() {
      studio.dispose();
      interior.remove(terminal);
      machine.dispose();
      root.traverse((mesh) => mesh.geometry?.dispose());
      exterior.shell.material.dispose();
      for (const material of Object.values(m)) {
        material.map?.dispose();
        material.dispose();
      }
    },
  };
}
