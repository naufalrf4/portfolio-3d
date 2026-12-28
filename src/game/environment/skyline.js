// Distant pilot-specific architecture. All outlines and luminous inlays are
// geometry in one batch, so they parallax with the street and its reflection.
const black = [0.043, 0, 0, 0];
const steel = [0.21, 0.013, 0.008, 0.004];
const glass = [0.08, 0.007, 0.026, 0.006];
const lit = [0, 1.96, 0, 0.014];
const tube = [0, 0, 1.7, 0.04];
const led = [0.24, 0.43, 0.061, 0.033];
const tau = 2 * Math.PI;

// Architecture is drawn facing +Z. Turn each facade toward the playable block.
function site(batch, [x, z, turn, scale]) {
  const c = Math.round(Math.cos((turn * tau) / 4));
  const s = Math.round(Math.sin((turn * tau) / 4));
  const point = ([u, y, v]) => [
    x + scale * (u * c + v * s),
    y * scale,
    z + scale * (v * c - u * s),
  ];
  function panel(a, b, c, d, color, cols, rows) {
    batch.quad(point(a), point(b), point(c), point(d), color, cols, rows);
  }
  function box(u, y, v, w, h, depth, color = steel, pitch = 0) {
    const [px, py, pz] = point([u, y, v]);
    const width = scale * (s ? depth : w),
      length = scale * (s ? w : depth);
    batch.block(px, py, pz + length / 2, width, h * scale, length, color, pitch * scale);
  }
  function beam(a, b, width, color) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dx = ((b[1] - a[1]) * width) / (2 * length),
      dy = ((a[0] - b[0]) * width) / (2 * length);
    const edge = ([u, y, v], sign) => [u + sign * dx, y + sign * dy, v];
    panel(edge(a, -1), edge(b, -1), edge(b, 1), edge(a, 1), color);
  }
  return { box, panel, beam };
}

// Midnight. Recessed setbacks, exposed lift shafts and radio spires.
function spire({ box, beam }, compact) {
  box(0, -18, 0, 4.5, 27, 3.7, glass, 0.46);
  for (let i = 0; i < 3; i++) {
    const w = 3.92 - i * 0.91;
    box(0, 9 + i * 1.46, 0, w, 1.4, w * 0.79, steel, 0.39);
    box(0, 10.4 + i * 1.46, 0, w + 0.05, 0.063, w * 0.79 + 0.05, i === 2 ? lit : led);
  }
  for (const side of [-1, 1]) {
    box(side * 1.95, -1, 1.81, 0.26, 10.64, 0.24, black);
    beam([side * 1.95, 3, 1.96], [side * 1.95, 9.64, 1.96], 0.076, tube);
    beam([side * 1.95, 9.64, 1.96], [side * 0.98, 10.72, 1.96], 0.076, tube);
    if (!compact) box(side * 0.8, 13.38, 0.47, 0.082, 1.4, 0.082, black);
  }
  box(0, 13.38, 0, 0.59, 1.17, 0.59, black);
  box(0, 14.55, 0, 0.114, 2.68, 0.114, steel);
  box(0, 16.66, 0, 0.148, 0.64, 0.148, lit);
}

// Ice towers. Pair the mirrored computer cores with a suspended data bridge.
function cores({ box, beam }, compact) {
  for (const side of [-1, 1]) {
    const x = side * 2.97;
    const h = side === 1 ? 13 : 16.5;
    box(x, -19, 0, 3.34, h + 19, 3.61, glass, 0.39);
    box(x + side * 1.23, 2, 0, 1.19, h - 0.82, 3.86, black);
    for (let i = 0; i < (compact ? 2 : 4); i++) {
      const u = x + side * (0.69 + i * 0.23);
      beam([u, 2 + i * 0.79, 1.97], [u, h + 1.18 - i * 0.46, 1.97], 0.11, i ? led : lit);
    }
    box(x, h, 0, 3.34, 0.13, 3.62, lit);
    box(x - side * 0.69, h + 0.13, -0.21, 1.56, 0.63, 2.74, steel);
    box(x - side * 1.59, -2, 1.84, 0.093, h + 2.11, 0.12, lit);
    box(x + side * 1.43, h + 1.18, 0, 0.12, 2, 0.13, tube);
  }
  for (const y of [5.3, 10.44]) {
    box(0, y, 0, 3.12, 0.82, 1.02, steel, 0.24);
    box(0, y - 0.06, 0, 3.12, 0.094, 1.06, tube);
    for (const side of [-1, 1])
      beam([side * 1.31, y - 1.19, 0.51], [side * 0.53, y - 0.06, 0.51], 0.19, black);
  }
}

// A stepped cross-section produces genuinely curved stacks without a per-stack mesh.
function foundry({ box, panel, beam }, compact) {
  const count = compact ? 8 : 12;
  function stack(x, z, radius, height) {
    const profile = [
      [0, 1.53],
      [0.39, 1],
      [0.74, 0.82],
      [0.84, 0.84],
      [0.87, 0.85],
      [0.965, 0.91],
      [1, 0.92],
    ];
    function vertex(i, [offset, r]) {
      const a = (tau * i) / count;
      return [x + radius * r * Math.cos(a), 3 + height * offset, z + radius * r * Math.sin(a)];
    }
    for (let i = 0; i < count; i++)
      for (let j = 1; j < profile.length; j++) {
        const [a, b] = [profile[j - 1], profile[j]];
        const color = j === 6 ? lit : j === 4 ? led : i % 3 ? steel : black;
        panel(vertex(i, a), vertex(i + 1, a), vertex(i + 1, b), vertex(i, b), color);
      }
  }
  box(0, -18, 0, 10.4, 21, 5.09, steel, 0.6);
  box(0, 3, 0, 10.45, 0.16, 5.14, lit);
  stack(-2.37, -0.37, 1.74, 9.74);
  stack(1.42, 0.42, 1.18, 7.41);
  for (let i = 0; i < 2; i++) {
    const x = 3.56 + i * 1.03;
    box(x, 3, 0, 0.62, 12 - i * 2, 0.62, black);
    for (let j = 0; j < 3; j++)
      box(x, 14.81 - i * 2 - j * 0.69, 0, 0.69, 0.2, 0.69, j === 0 ? lit : led);
    beam([x + 0.27, 4, 0.32], [x + 0.27, 14.82 - i * 2, 0.32], 0.071, tube);
  }
  for (let i = -5; i < 5; i++)
    beam(
      [i, 4 + (i % 2 === 0 ? 0 : 1), 2.59],
      [i + 1, 4 + (i % 2 === 0 ? 1 : 0), 2.59],
      0.11,
      black
    );
  box(0, 3.7, 2.51, 10.2, 0.37, 0.32, black);
  box(0, 5, 2.51, 10.2, 0.11, 0.32, lit);
}

// The viaduct bends in both plan and elevation, with a continuous light rail.
function interchange({ box, beam, panel }, compact) {
  const spans = compact ? 12 : 24;
  function rail(i, dy = 0, dz = 0) {
    const x = (i / spans - 0.5) * 32;
    return [x, 7.28 + 2.44 * Math.sin(x * 0.134) + dy, -x * x * 0.021 + dz];
  }
  for (let i = 0; i < spans; i++) {
    panel(rail(i), rail(i + 1), rail(i + 1, 0.76), rail(i, 0.76), black);
    panel(rail(i, 0.76), rail(i + 1, 0.76), rail(i + 1, 0.76, -1.4), rail(i, 0.76, -1.4), glass);
    beam(rail(i, 0.18, 0.03), rail(i + 1, 0.18, 0.03), 0.139, tube);
    beam(rail(i, 0.74, 0.03), rail(i + 1, 0.74, 0.03), 0.081, lit);
    if (i % (spans / 4) === 0) {
      const [x, y, z] = rail(i);
      box(x, -16, z - 0.76, 0.79, y + 16, 1.16, steel);
      for (const s of [-1, 1])
        beam([x, y - 2.1, z - 0.38], [x + s * 1.59, y - 0.16, z - 0.38], 0.36, black);
    }
  }
  for (const x of [3, 6.8]) {
    box(x, -16, -2.43, 1.96, 29, 2.4, glass, 0.41);
    box(x, 13, -2.43, 2.08, 0.146, 2.59, lit);
    box(x, 13.14, -2.43, 0.2, 1.65, 0.2, steel);
  }
  box(4.9, 11.7, -2.41, 2, 0.97, 1.65, black, 0.27);
  box(4.9, 12.67, -2.41, 2, 0.14, 1.73, tube);
}

export function buildSkyline(batch, index, compact) {
  const draw = [spire, cores, foundry, interchange][index];
  const sites = [
    [-30, -58, 0, 0.85],
    [0, -63, 0, 0.89],
    [24, -54, 0, 0.77],
    [-34, -23, 1, 0.65],
    [32, -12, -1, 0.74],
    [3, 32, 2, 0.65],
  ];
  if (index === 3) sites.splice(0, 3, [-20, -54, 0, 0.92], [19, -53, 0, 0.91]);
  for (const location of sites) draw(site(batch, location), compact);
  return batch.build();
}
