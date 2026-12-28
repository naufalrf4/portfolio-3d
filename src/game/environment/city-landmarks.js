import * as T from 'three';
import { ink, neon, beacon, rim } from './city.js';

const shell = [0.5, 0.021, 0.01, 0.16];
const frame = [0.13, 0.012, 0, 0.021];
const warm = [0.18, 0.29, 0, 0.36];
const tau = Math.PI * 2;

// Cylindrical forms use a few broad, hard-lit facets, like inked gouache.
function drum(batch, x, y, z, r, height, color, sides = 12) {
  const at = (i, h) => [
    x + r * Math.cos((i * tau) / sides),
    h,
    z + r * Math.sin((i * tau) / sides),
  ];
  for (let i = 0; i < sides; i++) {
    const face = color.map((c) => c * (0.68 + 0.32 * Math.cos(((i - 4) * tau) / sides)));
    const a = at(i, y + height),
      b = at(i + 1, y + height);
    batch.quad(at(i, y), at(i + 1, y), b, a, face);
    batch.quad(a, b, [x, y + height, z], [x, y + height, z], color);
  }
}

function line(batch, from, to, r, color) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to);
  const direction = b.clone().sub(a).normalize();
  const axis = Math.abs(direction.y) > 0.97 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0);
  const side = direction.clone().cross(axis).normalize().multiplyScalar(r);
  const top = direction.clone().cross(side);
  for (const dir of [side, top]) {
    batch.quad(
      a.clone().add(dir).toArray(),
      b.clone().add(dir).toArray(),
      b.clone().sub(dir).toArray(),
      a.clone().sub(dir).toArray(),
      color
    );
  }
}

function compressor(batch) {
  // A single compressor fits beside the About–Play span. Set the fan back
  // from the deck so the open side can still be approached on foot.
  const x = -4.89;
  const z = -16.07;
  batch.block(x, -1.94, z + 0.42, 1.87, 1.87, 2.14, frame);
  batch.block(x, -0.08, z + 0.02, 1.9, 1.48, 1.75, shell);
  batch.block(x, 1.28, z + 0.025, 1.91, 0.052, 1.76, neon);
  for (let j = 0; j < 9; j++) batch.banner(x - 0.77, 0.12 + j * 0.106, z + 0.044, 1.22, 0.067, ink);
  for (let j = 0; j < 3; j++)
    batch.banner(x + 0.62, 0.78 + j * 0.11, z + 0.044, 0.18, 0.065, j === 2 ? beacon : frame);
  drum(batch, x, 1.48, z - 0.86, 0.68, 0.16, ink, 16);
  drum(batch, x, 1.65, z - 0.86, 0.13, 0.035, shell, 10);
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8;
    line(
      batch,
      [x, 1.67, z - 0.86],
      [x + 0.595 * Math.cos(a), 1.67, z - 0.86 + 0.595 * Math.sin(a)],
      0.079,
      frame
    );
  }
}

function workshop(batch) {
  // The neon bracket is set into the front fascia, under the skyline.
  const x = 8.07,
    z = -19.84;
  batch.block(x, -2.6, z, 3.5, 2.15, 0.32, ink);
  batch.banner(x - 1.66, -2.52, z + 0.01, 3.32, 1.99, frame);
  for (const side of [-1, 1]) {
    const p = [x + 1.16 * side, -1.54, z + 0.05];
    for (const dy of [-0.52, 0.52])
      line(batch, p, [x + 0.54 * side, -1.54 + dy, z + 0.05], 0.079, neon);
  }
  line(batch, [x - 0.25, -2.28, z + 0.05], [x + 0.25, -0.77, z + 0.05], 0.095, beacon);
}

function play(batch) {
  const x = -2.41,
    z = -29.11;
  for (const dx of [-0.92, 0.92]) batch.block(x + dx, -1.5, z + 0.1, 0.12, 2.65, 0.12, frame);
  const triangle = [
    [x - 0.8, 0.44, z],
    [x + 1.3, 1.52, z],
    [x - 0.8, 2.6, z],
  ];
  for (let i = 0; i < 3; i++) {
    const a = triangle[i],
      b = triangle[(i + 1) % 3];
    line(batch, a, b, 0.144, ink);
    line(batch, [a[0], a[1], a[2] + 0.15], [b[0], b[1], b[2] + 0.15], 0.072, beacon);
  }
}

function broadcast(batch) {
  // Four tapered lattice sides remain readable when the camera circles behind.
  const x = 2.9,
    z = -50.9;
  const corner = (level, side) => {
    const angle = ((side + 0.5) * Math.PI) / 2;
    const radius = 1.59 - level * 0.19;
    return [x + radius * Math.cos(angle), level * 1.5, z + radius * Math.sin(angle)];
  };
  batch.block(x, -13, z + 1.67, 3.45, 13, 3.44, frame, 0.49);
  for (let i = 0; i < 7; i++)
    for (let side = 0; side < 4; side++) {
      const a = corner(i, side),
        b = corner(i, side + 1);
      const c = corner(i + 1, side),
        d = corner(i + 1, side + 1);
      const color = i % 2 ? shell : rim;
      line(batch, a, b, 0.044, ink);
      line(batch, a, c, 0.054, color);
      line(batch, a, d, 0.023, color);
      line(batch, b, c, 0.023, color);
    }
  for (const level of [4, 6, 7]) {
    const width = level === 4 ? 2.36 : 1.35;
    batch.block(x, level * 1.5, z + width / 2, width, 0.126, width, frame);
    batch.block(x, level * 1.5 + 0.126, z + width / 2, width, 0.052, width, beacon);
  }
  for (const dx of [-0.56, 0, 0.56]) {
    batch.block(x + dx, 9.22, z + 0.15, 0.098, 2.2, 0.098, ink);
    batch.block(x + dx, 9.42, z + 0.18, 0.2, 0.83, 0.18, shell);
  }
  drum(batch, x, 10.66, z, 0.067, 2.72, frame);
  drum(batch, x, 13.37, z, 0.154, 0.22, beacon);
}

// Narrow illuminated shop signs hang from the buildings lining the alleys.
// Their two faces read from the ground and when circling the opposite roof.
function alleyLights(batch, compact) {
  for (const side of [-1, 1]) {
    const x = side === -1 ? -18.66 : 20.42;
    for (const [i, z] of [-41.2, -31.2, -21.2, -11.2, -1.2, 8.8].entries()) {
      if (compact && i % 2) continue;
      const top = [2.45, 5.5, 1.18, 4.48, 2.92, 3.84][i];
      const tint = i % 2 ? beacon : neon;
      const center = x - side * 0.45;
      const height = 5.9 + (i % 3);
      batch.block(x + side * 0.38, -13, z + 0.14, 0.23, top + 13, 0.28, frame);
      batch.block(center, top - height, z + 0.17, 1.16, height, 0.34, ink);
      for (const y of [top - 0.29, top - height + 0.23]) {
        batch.block(x + side * 0.66, y, z + 0.07, 1.21, 0.15, 0.14, frame);
      }
      batch.block(center - side * 0.52, top - height, z + 0.19, 0.08, height, 0.38, tint);
      for (const dz of [-0.19, 0.19]) {
        const at = (a, b) => [center + a, top - b, z + dz];
        line(batch, at(-0.34, 0.83), at(-0.17, 0.64), 0.052, neon);
        line(batch, at(-0.17, 0.64), at(0.16, 0.83), 0.052, neon);
        line(batch, at(0.16, 0.83), at(0.34, 0.64), 0.052, neon);
        line(batch, at(-0.3, 1.92), at(0.3, 1.04), 0.08, beacon);
        for (let k = 0; k < 6; k++) {
          const y = 2.63 + k * 0.29;
          line(batch, at(-0.31, y), at(k % 3 ? 0.31 : 0.11, y), 0.044, k % 3 ? tint : warm);
        }
        line(batch, at(0, height - 0.37), at(0, 4.55), 0.11, tint);
      }
    }
  }
}

export function addLandmarks(batch, compact) {
  compressor(batch);
  alleyLights(batch, compact);
  workshop(batch);
  play(batch);
  broadcast(batch);
}

// One fixed batch for every suspension rig. All hardware stays behind the back
// edge or below the deck, leaving a clear window for the interactive display.
export function addDockLights(batch, bounds, stop, compact) {
  const [l, r, back, front] = bounds;
  const { x, path } = stop;
  // The basket and signal rings reach toward the court. Cantilever their
  // feet off the back so even the jump envelope clears the protruding rim.
  const z = back - (path === '/playground' || path === '/guestbook' ? 0.41 : 0.18);
  const cx = (l + r) / 2,
    cz = (front + back) / 2;
  const steps = compact ? 16 : 28;
  const hoop = (u, y, v, rx, rz, depth) => {
    const point = (i, h, scale = 1) => [
      u + rx * scale * Math.cos((tau * i) / steps),
      h,
      v + rz * scale * Math.sin((tau * i) / steps),
    ];
    for (let i = 0; i < steps; i++) {
      const panel = (h1, h2, k1, k2, color) =>
        batch.quad(
          point(i, h1, k1),
          point(i + 1, h1, k1),
          point(i + 1, h2, k2),
          point(i, h2, k2),
          color
        );
      panel(y, y - depth, 1, 0.96, frame);
      panel(y - depth, y - depth - 0.12, 0.96, 0.96, i % 4 === 0 ? warm : neon);
      panel(y - depth - 0.12, y - depth - 0.12, 0.96, 0.77, ink);
      panel(y - depth - 0.12, y - depth - 0.04, 0.77, 0.75, beacon);
    }
  };
  if (path === '/links' || path === '/chat') {
    for (const s of [-1, 1])
      hoop(cx + s * 2.67, -0.83, cz, 1.45, path === '/links' ? 2.79 : 1.93, 0.5);
  } else {
    hoop(cx, -0.89, cz, (r - l) * 0.39, (front - back) * 0.4, 0.56);
  }

  if (path === '/contact/meeting') {
    // A split dial frames the observatory. The clock hands stop at the break.
    for (const s of [-1, 1]) {
      const p = (i, scale = 1, offset = 0) => {
        const a = (1.355 * i) / steps;
        return [x + s * 4.48 * scale * Math.cos(a), -0.19 + 5.87 * scale * Math.sin(a), z + offset];
      };
      for (let i = 0; i < steps; i++) {
        batch.quad(p(i), p(i + 1), p(i + 1, 1.062), p(i, 1.062), frame);
        batch.quad(p(i, 1.062), p(i + 1, 1.062), p(i + 1, 1.062, -0.33), p(i, 1.062, -0.33), shell);
        batch.quad(
          p(i, 0.998, 0.012),
          p(i + 1, 0.998, 0.012),
          p(i + 1, 1.011, 0.012),
          p(i, 1.011, 0.012),
          neon
        );
        if (i % 4 === 0) line(batch, p(i, 0.953, 0.024), p(i, 1.05, 0.024), 0.041, beacon);
      }
      line(batch, p(steps, 1.05), p(steps, 0.96), 0.064, warm);
      batch.block(x + s * 4.55, -0.96, z + 0.26, 0.67, 1.35, 0.62, frame);
    }
  } else if (path === '/chat') {
    // Two cantilevered platform canopies, with lit soffits and cut-out trusses.
    for (const side of [-1, 1]) {
      // The east eave clears the Services landing, even during a boosted
      // jump. Its supports cantilever from the underside of the platform.
      const rise = side > 0 ? 1.82 : 0;
      const end = x + side * (side > 0 ? 5.42 : 4.82);
      for (const offset of [0, 2.7]) {
        if (side > 0) batch.block(x + 4.85, -0.73, z + offset + 0.43, 1.44, 0.35, 0.8, shell);
        batch.block(end, -0.88, z + offset, 0.19, 5.31 + rise, 0.24, frame);
        batch.block(end, 0.25, z + offset + 0.035, 0.068, 2.22, 0.073, neon);
        line(
          batch,
          [end, 3.18 + rise, z + offset],
          [end - side * 1.45, 4.32 + rise, z + offset],
          0.076,
          shell
        );
      }
      for (let i = 0; i < 3; i++) {
        const height = 4.27 + rise + i * 0.131;
        batch.block(end - side * (0.265 + i * 0.607), height, z + 3.07, 0.66, 0.16, 3.37, frame);
        batch.block(
          end - side * (0.265 + i * 0.607),
          height - 0.04,
          z + 3.08,
          0.64,
          0.046,
          3.36,
          i === 2 ? beacon : neon
        );
      }
      for (let i = -2; i <= 2; i++) {
        const h = 0.37 + 0.75 * Math.cos(i * 0.69);
        batch.block(
          x + side * 3.86 + 0.196 * i,
          (side > 0 ? 4.05 : 2.45) + rise - h * 0.5,
          z,
          0.105,
          h,
          0.137,
          i ? neon : beacon
        );
      }
    }
  } else if (path === '/links') {
    // Linked neon loops on opposing mooring pylons.
    for (const side of [-1, 1]) {
      // The western mooring sits on an outrigger clear of the Links landing.
      const u = x + side * (side < 0 ? 6.05 : 4.03);
      if (side < 0) {
        batch.block(x - 5.18, -0.77, z + 0.54, 2.21, 0.33, 0.86, frame);
        batch.block(x - 5.18, -0.61, z + 0.56, 2.13, 0.049, 0.12, neon);
      }
      batch.block(u, -0.85, z, 0.23, 2.47, 0.31, frame);
      batch.block(u, 1.58, z + 0.04, 0.5, 0.14, 0.43, warm);
      for (const j of [-1, 1]) {
        const p = (i) => {
          const a = (tau * i) / steps;
          return [
            u + side * (0.35 * Math.cos(a) + 0.27 * Math.sin(a) + 0.166 * j),
            2.77 + 0.669 * Math.sin(a) + 0.39 * j,
            z + 0.119 * j,
          ];
        };
        for (let i = 0; i < steps; i++) line(batch, p(i), p(i + 1), 0.052, j === 1 ? neon : beacon);
      }
      for (let i = 0; i < 4; i++)
        batch.block(
          x + side * 4.03,
          -0.62,
          cz - 1.82 + i * 1.25,
          1.32,
          0.16,
          0.57,
          i % 2 ? frame : neon
        );
    }
  } else if (path === '/guestbook') {
    const u = l + 1.16;
    batch.block(u, -0.59, back + 0.09, 0.76, 0.37, 0.95, frame);
    drum(batch, u, -0.83, z, 0.39, 3.74, frame, 8);
    drum(batch, u, 2.91, z, 0.61, 0.14, shell, 8);
    drum(batch, u, 3.05, z, 0.251, 1.46, warm, 8);
    for (let i = 0; i < 3; i++)
      drum(batch, u, 3.16 + i * 0.55, z, 0.76 - i * 0.167, 0.083, i === 1 ? beacon : neon, 12);
    line(batch, [u, 4.46, z], [u, 5.13, z], 0.054, frame);
    drum(batch, u, 5.1, z, 0.102, 0.21, beacon, 8);
  } else if (path === '/playground') {
    // Court backboard and basket occupy the corner opposite the game screen.
    const u = l + 0.94;
    batch.block(u, -0.59, back + 0.09, 0.56, 0.37, 0.95, frame);
    batch.block(u, -0.88, z - 0.19, 0.17, 4.27, 0.26, frame);
    batch.block(u, 2.41, z + 0.11, 1.79, 1.19, 0.15, ink);
    for (const h of [2.44, 3.51]) batch.banner(u - 0.83, h, z + 0.119, 1.66, 0.057, neon);
    for (const s of [-1, 1])
      batch.banner(u + s * 0.791 - 0.034, 2.5, z + 0.119, 0.068, 1.024, neon);
    const p = (i, h, radius) => [
      u + radius * Math.cos((tau * i) / 12),
      h,
      z + 0.42 + radius * Math.sin((tau * i) / 12),
    ];
    for (let i = 0; i < 12; i++) {
      line(batch, p(i, 2.57, 0.31), p(i + 1, 2.57, 0.31), 0.03, beacon);
      if (i % 2 === 0) line(batch, p(i, 2.57, 0.31), p(i + 1, 2.17, 0.186), 0.011, warm);
    }
  }
}
