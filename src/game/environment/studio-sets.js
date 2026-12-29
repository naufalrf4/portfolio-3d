import * as T from 'three';
import { studioBatch } from './studio-batch.js';

const ink = 0x141423,
  steel = 0x78809a,
  bone = 0xffedcf;
const ochre = 0xdc8856,
  wood = 0x854336,
  safety = 0xffbb29;
const sky = 0x4feef7,
  coral = 0xff537c,
  violet = 0x8168d9;
const sides = [-1, 1],
  half = Math.PI / 2;
const light = (color) => new T.Color(color).multiplyScalar(2.35);
const mint = light(0x67fff1),
  amber = light(0xffcf70),
  lime = light(0xb5fc46);

// The frame sits in front of the two leaves, which slide behind it. Cabinet
// variants use the bed and nightstand footprint already owned by movement.
function timber({ box, beam, add, disc }, gate) {
  for (const side of sides) {
    box(wood, [0.25, 4.02, 0.2], [side * 1.69, 2.01, -4.25]);
    box(ochre, [0.055, 3.89, 0.05], [side * 1.6, 1.99, -4.14]);
    beam(wood, 0.18, [side * 1.7, 2.68], [side * 0.75, 3.8], -4.25);
    for (const y of [0.26, 1.12, 2.83]) box(ink, [0.33, 0.15, 0.24], [side * 1.69, y, -4.25]);
  }
  box(wood, [10.5, 0.26, 0.21], [0, 3.77, -4.26]);
  for (const [x, y, r] of [
    [-2.61, 2.39, 0.39],
    [-3.7, 2.87, 0.27],
    [4.64, 2.53, 0.32],
  ]) {
    box(ink, [0.033, 3.8 - y, 0.033], [x, (3.8 + y) / 2, -4.08]);
    add(ink, new T.CylinderGeometry(0.09, 0.12, 0.21, 10), [x, y + 0.18, -4.08]);
    add(0xe34135, new T.CylinderGeometry(r * 0.36, r, 0.31, 14), [x, y, -4.08]);
    add(amber, new T.CylinderGeometry(r * 0.96, r * 0.99, 0.039, 14), [x, y - 0.165, -4.08]);
    add(amber, new T.SphereGeometry(r * 0.29, 10, 6), [x, y - 0.188, -4.08]);
  }
  // A table radio sits on the sill beneath the task light.
  box(wood, [1.51, 0.082, 0.46], [-2.71, 1.104, -4.293]);
  box(ink, [1.085, 0.565, 0.17], [-2.73, 1.42, -4.202]);
  box(ochre, [1.038, 0.516, 0.054], [-2.73, 1.42, -4.098]);
  disc(ink, 0.218, [-2.96, 1.418, -4.056], 0.04);
  disc(0x5b4350, 0.152, [-2.96, 1.418, -4.031], 0.024);
  disc(ink, 0.073, [-2.96, 1.418, -4.009], 0.024);
  box(ink, [0.412, 0.114, 0.025], [-2.472, 1.541, -4.056]);
  box(mint, [0.363, 0.031, 0.031], [-2.472, 1.541, -4.038]);
  for (const x of [-2.595, -2.36]) disc(bone, 0.073, [x, 1.319, -4.045]);
  for (let i = 0; i < 6; i++)
    gate.box(i % 2 ? 0x6d3641 : wood, [0.222, 0.74, 0.036], [0.134 + 0.236 * i, 0.43, -4.397]);
  gate.beam(steel, 0.062, [0.04, 0.15], [1.39, 0.71], -4.36, 0.035);
  gate.box(ochre, [1.432, 0.072, 0.18], [0.725, 0.899, -4.49]);
  gate.box(mint, [1.41, 0.022, 0.026], [0.725, 0.785, -4.37]);
  gate.box(ink, [0.042, 2.08, 0.044], [0.78, 1.98, -4.5]);
}

function pressureLock({ box, beam }, gate) {
  for (const side of sides) {
    const x = side * 1.72;
    box(0xa9c7e4, [0.36, 3.08, 0.24], [x, 1.54, -4.22]);
    box(ink, [0.25, 1.8, 0.058], [x, 1.57, -4.088]);
    box(mint, [0.057, 1.54, 0.035], [x, 1.57, -4.045]);
    beam(0xa9c7e4, 0.35, [x, 2.92], [side * 0.88, 3.7], -4.22);
  }
  box(0xa9c7e4, [1.84, 0.32, 0.3], [0, 3.66, -4.22]);
  // Two console wings carry rows of syntax in the pilot's monitor colours.
  for (const [x, y] of [
    [-2.92, 1.86],
    [-2.92, 2.97],
    [4.77, 2.02],
  ]) {
    const width = x < 0 ? 1.68 : 0.92;
    if (y < 2.5) box(steel, [0.14, 2.68, 0.07], [x, 2.402, -4.386]);
    box(0xbadbee, [width, 0.99, 0.14], [x, y, -4.26]);
    box(0x0b1334, [width - 0.105, 0.865, 0.04], [x, y, -4.167]);
    for (let i = 0; i < 6; i++) {
      const length = width * (0.24 + ((i * 3) % 5) * 0.081);
      box(
        [sky, coral, bone][i % 3],
        [length, 0.034, 0.012],
        [x - width * 0.33 + length / 2 + (i % 2) * 0.09, y + 0.29 - 0.114 * i, -4.138]
      );
    }
  }
  gate.box(0x91afc4, [1.35, 0.75, 0.036], [0.725, 0.44, -4.39]);
  gate.box(ink, [1.28, 0.39, 0.08], [0.71, 0.41, -4.361]);
  for (let i = 0; i < 6; i++)
    gate.box(steel, [0.054, 0.25, 0.035], [0.69 + 0.109 * i, 0.41, -4.31], -0.32);
  gate.ring(ink, 1.316, 0.122, [0, 1.64, -4.49], -half, Math.PI);
  gate.ring(0xd1e6ed, 1.319, 0.087, [0, 1.64, -4.425], -half, Math.PI);
  gate.ring(mint, 1.234, 0.021, [0, 1.64, -4.402], -half, Math.PI);
  for (let i = -1; i <= 2; i++) {
    const a = (i * Math.PI) / 5;
    gate.box(ink, [0.194, 0.109, 0.047], [1.32 * Math.cos(a), 1.64 + 1.32 * Math.sin(a), -4.34], a);
    gate.box(
      coral,
      [0.093, 0.037, 0.022],
      [1.32 * Math.cos(a), 1.64 + 1.32 * Math.sin(a), -4.312],
      a
    );
  }
}

function foundry({ box, beam, ring, disc }, gate, bay) {
  for (const side of sides) {
    const x = side * 1.71;
    box(ink, [0.39, 3.94, 0.25], [x, 1.97, -4.24]);
    for (const shift of [-0.15, 0.15]) box(safety, [0.072, 3.88, 0.07], [x + shift, 1.95, -4.1]);
    for (let i = 0; i < 8; i++)
      box(steel, [0.064, 0.5, 0.065], [x, 0.24 + 0.47 * i, -4.106], (i % 2 ? 1 : -1) * 0.45);
    box(safety, [0.43, 0.42, 0.31], [x, 1.02, -4.23]);
  }
  box(ink, [10.4, 0.34, 0.24], [0, 3.52, -4.21]);
  box(safety, [10.4, 0.09, 0.28], [0, 3.68, -4.21]);
  const x = -2.94,
    y = 1.99;
  for (const offset of [-0.61, 0.61]) box(steel, [0.1, 2.47, 0.08], [x + offset, 2.13, -4.35]);
  ring(ink, 0.73, 0.147, [x, y, -4.23]);
  ring(safety, 0.737, 0.093, [x, y, -4.147]);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      px = x + 0.885 * Math.cos(a),
      py = y + 0.885 * Math.sin(a);
    box(safety, [0.245, 0.184, 0.126], [px, py, -4.19], a);
    if (i % 2 === 0) beam(0xbf673c, 0.135, [x, y], [px, py], -4.23);
  }
  disc(ink, 0.287, [x, y, -4.13], 0.15);
  disc(steel, 0.195, [x, y, -4.035]);
  disc(amber, 0.094, [x, y, -3.98], 0.048);
  for (let i = 0; i < 5; i++)
    gate.box(safety, [0.11, 0.351, 0.061], [0.185 + 0.268 * i, 0.444, -4.383], -0.38);
  for (const y of [0.147, 0.712]) gate.box(steel, [1.38, 0.051, 0.051], [0.724, y, -4.376]);
  gate.box(steel, [1.42, 0.114, 0.08], [0.725, 0.84, -4.38]);
  gate.beam(safety, 0.142, [1.36, 0.88], [1.36, 2.5], -4.49);
  gate.beam(safety, 0.14, [1.36, 2.45], [0.85, 2.97], -4.49);
  bay.box(0x743332, [2.68, 0.96, 3.69], [4, 0.48, -2.65]);
  bay.box(steel, [2.71, 0.115, 3.76], [4, 1.02, -2.65]);
  for (let i = 0; i < 4; i++) {
    bay.box(ink, [2.39, 0.174, 0.035], [4, 0.175 + i * 0.21, -0.79]);
    bay.box(safety, [1.15, 0.024, 0.04], [4, 0.2 + i * 0.21, -0.75]);
    bay.box(ink, [0.034, 0.175, 3.31], [2.652, 0.175 + i * 0.21, -2.65]);
    bay.box(steel, [0.04, 0.031, 1.33], [2.619, 0.2 + i * 0.21, -2.65]);
  }
  // The jig and articulated clamp sit over the tool cabinet, clear of the notes.
  bay.box(ink, [0.86, 0.257, 0.84], [4.61, 1.18, -2]);
  bay.beam(safety, 0.29, [4.61, 1.27], [4.97, 2.62], -2, 0.35);
  bay.beam(safety, 0.23, [4.97, 2.62], [3.63, 2.14], -2, 0.32);
  for (const [x, y] of [
    [4.61, 1.27],
    [4.97, 2.62],
    [3.63, 2.14],
  ])
    bay.disc(ink, 0.203, [x, y, -1.91], 0.39);
  for (const side of sides) bay.beam(steel, 0.083, [3.63, 2.14], [3.63 + side * 0.17, 1.78], -2);
  bay.box(ink, [0.72, 1.08, 0.88], [2.22, 0.54, -4.018]);
  bay.box(amber, [0.56, 0.056, 0.058], [2.22, 0.94, -3.56]);
}

function switchyard({ box, beam, ring }, gate, bay) {
  for (const side of sides) {
    const x = side * 1.73;
    box(0x3d325a, [0.44, 3.9, 0.29], [x, 1.95, -4.24]);
    for (let i = 0; i < 10; i++) {
      box(ink, [0.39, 0.216, 0.044], [x, 0.41 + i * 0.315, -4.071]);
      box(i % 3 ? lime : violet, [0.17, 0.037, 0.027], [x - 0.033, 0.41 + i * 0.315, -4.037]);
    }
    beam(steel, 0.105, [x, 2.75], [side * 0.84, 3.66], -4.33);
  }
  for (let i = 0; i < 3; i++) {
    box(i === 1 ? violet : ink, [9.63, 0.148, 0.13], [0, 3.45 + i * 0.207, -4.21]);
    ring(i === 1 ? lime : violet, 0.695 + i * 0.124, 0.031, [-2.96, 2.95, -4.17], Math.PI, Math.PI);
  }
  box(0x352c57, [2.17, 0.532, 0.29], [-2.96, 3.144, -4.236]);
  for (let i = 0; i < 8; i++)
    box(i % 2 ? lime : steel, [0.164, 0.064, 0.053], [-3.849 + 0.251 * i, 3.193, -4.063]);
  gate.box(0x322453, [1.31, 0.68, 0.011], [0.72, 0.435, -4.401]);
  for (let i = 0; i < 3; i++) {
    gate.box(ink, [1.226, 0.146, 0.04], [0.713, 0.237 + i * 0.203, -4.379]);
    gate.box(i === 2 ? lime : violet, [0.342, 0.044, 0.028], [0.34, 0.24 + i * 0.203, -4.345]);
    for (let n = 0; n < (gate.compact ? 2 : 4); n++)
      gate.box(
        steel,
        [0.028, 0.091, 0.028],
        [0.94 + n * (gate.compact ? 0.164 : 0.082), 0.24 + i * 0.203, -4.345]
      );
  }
  gate.beam(violet, 0.105, [1.386, 2.13], [0.66, 2.98], -4.503);
  gate.beam(lime, 0.04, [1.38, 1.84], [0.429, 2.98], -4.487);
  for (const [x, z, w, h, d, base] of [
    [2.22, -4.02, 0.7, 1.44, 0.84, 0],
    [4.02, -2.694, 2.56, 1.05, 3.737, 0],
    [4.61, -1.635, 1.16, 2.19, 1.55, 1.05],
  ]) {
    bay.box(0x1a1634, [w, h, d], [x, base + h / 2, z]);
    const front = z + d / 2;
    for (const side of sides)
      bay.box(violet, [0.061, h, 0.05], [x + side * (w / 2 - 0.046), base + h / 2, front + 0.018]);
    for (let i = 0; i < Math.floor(h / 0.25); i++) {
      const y = base + 0.167 + i * 0.25;
      bay.box(steel, [w * 0.75, 0.184, 0.044], [x, y, front + 0.021]);
      bay.box(ink, [w * 0.52, 0.11, 0.026], [x - w * 0.08, y, front + 0.056]);
      bay.box(i % 3 ? lime : coral, [0.05, 0.05, 0.025], [x + w * 0.297, y, front + 0.056]);
    }
  }
  for (let k = 0; k < 3; k++) {
    const z = -1.506 - 1.16 * k;
    bay.box(violet, [0.065, 0.94, 1.085], [2.723, 0.529, z]);
    const rows = bay.compact ? 3 : 4;
    for (let i = 0; i < rows; i++) {
      const y = 0.094 + ((i + 0.5) * 0.87) / rows;
      bay.box(ink, [0.05, 0.185, 1.045], [2.68, y, z]);
      bay.box(steel, [0.041, 0.069, 0.571], [2.646, y, z - 0.106]);
      bay.box(i % 2 ? lime : coral, [0.036, 0.053, 0.07], [2.646, y, z + 0.363]);
    }
  }
}

function conservatory({ box, beam, add, compact }, gate) {
  const greens = [0x308952, 0x39b99b, 0x9ddd38, 0x61a747];
  // A folded midrib, a narrow stem and a pointed tip. The same blade is used
  // throughout the climbing plants, including the two moving trellises.
  const leaf = new T.BufferGeometry();
  leaf.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, -1, 0, -1, -0.35, 0, -0.72, 0.31, 0.09, 0, 1, -0.34, 0.72, 0.31, 0.09, 1, -0.35, 0, 0,
        -0.24, 0.81, 0, -0.24, -0.41,
      ],
      3
    )
  );
  const faces = [];
  for (let i = 0; i < 6; i++) faces.push((i + 1) % 6, i, 6, i, (i + 1) % 6, 7);
  leaf.setIndex(faces);
  leaf.computeVertexNormals();
  function frond(x, y, z, i, scale) {
    add(greens[i % 4], leaf, [x, y, z], Math.cos(i * 2.48) * 1.21, [
      0.16 * scale,
      0.336 * scale,
      0.122 * scale,
    ]);
  }
  for (const side of sides) {
    const x = side * 1.704;
    beam(wood, 0.318, [x, 0.015], [x + side * 0.1, 2.795], -4.256);
    beam(wood, 0.18, [x, 1.64], [side * 2.846, 3.512], -4.252);
    beam(ochre, 0.136, [x, 2.42], [side * 0.825, 3.477], -4.269);
    box(0xb66848, [0.51, 0.61, 0.34], [x, 0.31, -4.24]);
    const leaves = compact ? 16 : 23;
    for (let i = 0; i < leaves; i++) {
      const t = i / (leaves - 1);
      frond(
        x + side * (0.122 + Math.sin(17 * t) * 0.134),
        0.69 + t * 2.323,
        -4.101 - (i % 2) * 0.052,
        i,
        0.96
      );
    }
  }
  for (const [x, y] of [
    [-2.75, 1.54],
    [-3.88, 2.25],
    [4.705, 2.046],
  ]) {
    for (const side of sides) beam(ochre, 0.021, [x + 0.265 * side, y], [x, 3.8], -4.198);
    add(0xcd714e, new T.CylinderGeometry(0.318, 0.184, 0.328, 10), [x, y, -4.196]);
    for (let i = 0; i < (compact ? 8 : 14); i++)
      frond(
        x + 0.244 * Math.sin(i),
        y + 0.24 + Math.sin(i * 2.6) * 0.121,
        -4.168 + 0.091 * Math.sin(i * 2.9),
        i,
        1.23
      );
    for (let i = 0; i < 5; i++)
      frond(x - 0.307 + 0.047 * Math.sin(i), y - i * 0.123, -4.103, i, 0.53);
  }
  for (let i = 0; i < 7; i++)
    gate.box(i % 2 ? wood : 0xa76142, [0.184, 0.82, 0.044], [0.123 + i * 0.198, 0.423, -4.405]);
  gate.beam(ochre, 0.064, [1.418, 1.367], [0.042, 2.864], -4.493);
  gate.box(ochre, [0.046, 2.108, 0.068], [0.926, 1.913, -4.495]);
  gate.box(0x398557, [1.41, 0.135, 0.066], [0.724, 0.806, -4.375]);
  gate.beam(0x296741, 0.067, [0.23, 0.806], [1.32, 1.241], -4.404);
  const trellis = leaf.clone();
  for (let i = 0; i < (compact ? 11 : 16); i++) {
    const t = i / (compact ? 10 : 15);
    gate.add(
      greens[i % 4],
      trellis,
      [0.231 + t * 1.075, 0.885 + 0.38 * t * t, -4.37 - (i % 3) * 0.012],
      Math.sin(i * 2.25) * 1.24,
      [0.109, 0.183 + t * 0.083, 0.093]
    );
  }
  for (let i = 0; i < 4; i++)
    gate.disc(i % 2 ? amber : coral, 0.047, [0.47 + i * 0.246, 0.923 + 0.057 * i, -4.291], 0.058);
}

function atelier({ box, beam, disc, add }, gate) {
  const paint = [coral, 0xff873e, 0xffd037, 0x41d5bf, 0x515fc7, violet];
  for (const side of sides) {
    box(0x552248, [0.318, 3.84, 0.213], [side * 1.747, 1.92, -4.239]);
    for (let i = 0; i < 6; i++) {
      box(paint[i], [0.266, 0.525, 0.082], [side * 1.747, 0.357 + 0.627 * i, -4.101], side * 0.08);
      beam(paint[i], 0.074, [0, 3.09], [side * (i + 1) * 0.41, 4.06], -4.2);
    }
  }
  // An easel, with a small original cut-paper sunset made from layered solids.
  const x = -3.184;
  for (const side of sides)
    beam(wood, 0.123, [x + side * 0.784, 0.02], [x + side * 0.092, 3.66], -4.258);
  box(wood, [1.805, 2.064, 0.086], [x, 2.098, -4.194]);
  box(0x542462, [1.68, 1.94, 0.042], [x, 2.098, -4.125]);
  disc(light(0xffbd4a), 0.47, [x + 0.095, 2.42, -4.075], 0.045);
  function cutout(color, z, points) {
    const outline = new T.Shape(points.map(([u, v]) => new T.Vector2(u, v)));
    add(color, new T.ShapeGeometry(outline), [x, 0, z]);
  }
  cutout(0xfa6292, -4.041, [
    [-0.84, 1.4],
    [-0.84, 2.24],
    [-0.55, 2.434],
    [0.03, 1.98],
    [0.392, 2.258],
    [0.84, 2.01],
    [0.84, 1.4],
  ]);
  cutout(violet, -4.027, [
    [-0.84, 1.361],
    [-0.84, 1.91],
    [-0.47, 1.78],
    [-0.21, 2.175],
    [0.25, 1.81],
    [0.84, 2.421],
    [0.84, 1.36],
  ]);
  box(0x159f9d, [1.68, 0.577, 0.021], [x, 1.423, -4.008]);
  for (const [i, w] of [0.647, 0.394, 0.216].entries())
    box(amber, [w, 0.025, 0.014], [x + 0.195, 1.603 - i * 0.124, -3.984]);
  cutout(bone, -3.974, [
    [-0.628, 1.528],
    [-0.311, 1.998],
    [-0.309, 1.532],
  ]);
  cutout(safety, -3.968, [
    [-0.268, 1.529],
    [-0.268, 1.882],
    [-0.128, 1.528],
  ]);
  cutout(ink, -3.953, [
    [-0.699, 1.486],
    [-0.034, 1.486],
    [-0.148, 1.372],
    [-0.604, 1.372],
  ]);
  box(ochre, [2.03, 0.095, 0.312], [x, 1.08, -4.12]);
  for (let i = 0; i < 6; i++)
    gate.box(paint[i], [0.18, 0.61, 0.052], [0.176 + i * 0.214, 0.443, -4.377], -0.2);
  gate.beam(0x552248, 0.092, [1.38, 1.02], [0.16, 2.98], -4.511);
  gate.beam(coral, 0.044, [1.38, 1.19], [0.329, 2.98], -4.476);
}

const studios = [
  ['Lantern loft', timber, 0x393050, 0x474073],
  ['Pressure lock', pressureLock, 0x465881, 0x327e96],
  ['Machine shop', foundry, 0x47404b],
  ['Exchange racks', switchyard, 0x282343],
  ['Conservatory', conservatory, 0x264844, 0x197968],
  ['Print atelier', atelier, 0x633657, 0x8a43ae],
];

export function studioSets(rear, doors, sleeping, { paint, fabric }, compact) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.14,
  });
  let current,
    pieces = [];
  function release() {
    const geometries = new Set();
    for (const part of pieces) {
      part.removeFromParent();
      geometries.add(part.geometry);
    }
    for (const geometry of geometries) geometry.dispose();
    pieces = [];
  }
  function mount(parent, geometry, name) {
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    parent.add(mesh);
    pieces.push(mesh);
    return mesh;
  }
  return {
    setRole(id) {
      if (current === id) return;
      const [name, draw, wall, blanket] = studios[id];
      const frame = studioBatch(compact),
        gate = studioBatch(compact);
      const bay = blanket === undefined ? studioBatch(compact) : null;
      gate.box(ink, [1.45, 0.87, 0.16], [0.725, 0.435, -4.49]);
      gate.box(steel, [0.037, 2.98, 0.068], [0.019, 1.49, -4.501]);
      draw(frame, gate, bay);
      release();
      paint.color.set(wall);
      if (!bay) fabric.color.set(blanket);
      // Half-depth relief keeps the sill clear of the pilot at the -3.96 m
      // indoor limit and allows the glass to run behind the fixed side posts.
      const backdrop = mount(rear, frame.finish(), name);
      backdrop.scale.z = 0.5;
      backdrop.position.z = -2.22;
      // Slide the relief on the glass plane at z = -4.49. It must pass
      // behind the pinned notes at -4.35, including the airlock latches.
      const panel = gate
        .finish()
        .scale(1, 1, 0.5)
        .translate(0, 0, -4.49 / 2);
      for (const [i, door] of doors.entries())
        mount(door, panel, 'Sliding panel').scale.x = i ? 1 : -1;
      sleeping.visible = !bay;
      if (bay) mount(sleeping.parent, bay.finish(), 'Equipment bay');
      current = id;
    },
    dispose() {
      release();
      material.dispose();
    },
  };
}
