import * as T from 'three';
import { createInkBatch, createInkMaterial, ink } from './city.js';

// A wall is a cutaway only if it stands between the camera and the pilot.
// Crossing the doorway in either direction must never put a panel over them.
export function outsideStudio(eye, pilot) {
  return (
    (eye.z < -5.1 && pilot.z < -4.88) ||
    (eye.z > 4.52 && pilot.z > 4.25) ||
    (eye.x < -5.92 && pilot.x < -5.57) ||
    (eye.x > 5.92 && pilot.x > 5.57) ||
    (eye.y > 5.3 && pilot.y > 4.38)
  );
}

// The roof, service walls and doorway are a single draw with the same ink
// shader as the city. Leave the entrance open to the actual furnished room.
export function studioExterior() {
  const batch = createInkBatch();
  const { block, quad } = batch;
  const skin = [0.43, 0.023, 0.019, 0.016];
  const seam = [0.11, 0.019, 0.03, 0.002];
  const steel = [0.4, 0.035, 0.058, 0.08];
  const tube = [0, 0, 0.78, 0.034];
  const stripe = [0.16, 0.53, 0, 0.011];
  const lit = [0, 0.85, 0.014, 0.12];

  // Align the baked joints and threshold with the indoor mirror in rooftop.js.
  block(0, -0.38, 4.26, 11.26, 0.35, 9.1, ink, 0, [0.3, 0.004, 0.006, 0.004]);
  function strip(x1, x2, z1, z2, color, y = -0.016) {
    quad([x1, y, z2], [x2, y, z2], [x2, y, z1], [x1, y, z1], color);
  }
  for (let i = -3; i < 3; i++) {
    const x = (i + 0.5) / 0.47;
    strip(x - 0.021, x + 0.021, -4.8, 4.2, ink);
  }
  for (let i = -4; i < 3; i++) {
    const z = (i + 0.5) / 0.82;
    strip(-5.5, 5.5, z - 0.014, z + 0.014, ink);
  }
  strip(-1.4, 1.4, -3.98, -3.9, [0, 0.11, 0, 0], -0.012);
  block(0, -0.4, 4.31, 11.36, 0.06, 9.2, stripe);
  block(0, 4.3, 4.34, 11.42, 0.15, 9.32, seam, 0, skin);
  block(0, 4.45, 4.3, 11.34, 0.046, 9.24, stripe);
  block(0, 0, 4.28, 11.12, 4.3, 0.07, skin);
  block(0, 3.73, -4.89, 11.12, 0.57, 0.085, seam);
  block(0, 3.8, -4.98, 3.14, 0.065, 0.04, tube);
  for (const side of [-1, 1]) {
    const x = side * 5.61;
    // Closed side walls with recessed louvers, conduit and corner braces.
    block(x, 0, 4.24, 0.08, 4.3, 9.09, skin);
    for (const z of [4.32, 1.23, -1.79, -4.72]) {
      block(x, 0, z, 0.26, 4.31, 0.19, ink);
      block(x + side * 0.145, 0.43, z - 0.056, 0.033, 3.38, 0.078, steel);
    }
    for (const z of [3.89, 0.85, -2.17]) {
      block(x, 1.06, z, 0.18, 2.05, 2.45, seam);
      for (let n = 0; n < 7; n++)
        block(x + side * 0.12, 1.2 + n * 0.26, z - 0.1, 0.074, 0.11, 2.25, n === 6 ? tube : skin);
    }
    block(x + side * 0.14, 0.64, 4.22, 0.055, 0.18, 8.97, stripe);
    block(x + side * 0.14, 3.86, 4.2, 0.055, 0.06, 9.01, tube);
    block(x + side * 0.16, 1.72, 0.96, 0.11, 0.58, 2.68, steel);
    // Frame each window without spanning the 2.6 m walking lane.
    const mid = side * 3.51;
    block(mid, 0, -4.83, 4.1, 0.86, 0.12, skin);
    block(mid, 0.84, -4.87, 4.1, 0.09, 0.16, steel);
    block(mid, 0.66, -4.96, 3.7, 0.055, 0.04, stripe);
    for (let n = 0; n < 6; n++)
      block(mid + side * (1.33 - n * 0.14), 0.21, -4.96, 0.064, 0.28, 0.04, steel);
    block(mid, 3.31, -4.78, 3.79, 0.43, 0.09, ink);
    for (const post of [1.52, 5.4]) {
      block(side * post, 0, -4.83, 0.21, 4.3, 0.23, ink);
      block(side * post, 0.24, -5.06, 0.059, 3.29, 0.025, tube);
    }
    // Rear service bay and the two collectors on the roof.
    block(mid, 0.28, 4.36, 3.27, 3.48, 0.08, seam);
    for (let i = 0; i < 5; i++)
      block(mid, 0.65 + i * 0.59, 4.41, 2.91, 0.22, 0.05, i === 3 ? stripe : skin);
    block(side * 1.82, 0, 4.42, 0.13, 4.31, 0.16, ink);
    block(side * 1.82, 0.18, 4.45, 0.052, 3.8, 0.04, tube);
    block(mid, 4.49, 3.12, 2.9, 0.33, 3.63, ink, 0, seam);
    for (let i = 0; i < 6; i++) block(mid, 4.82, 2.93 - 0.56 * i, 2.53, 0.036, 0.26, steel);
  }
  // The embossed terminal prompt identifies the studio from the southern docks.
  block(0, 0.12, 4.38, 3.45, 3.87, 0.1, ink);
  for (const side of [-1, 1]) {
    const y = 2.22 + side * 0.85;
    quad([-1.15, y, 4.4], [-0.72, y, 4.4], [0.16, 2.22, 4.4], [-0.27, 2.22, 4.4], lit);
  }
  block(0.65, 1.37, 4.42, 1.19, 0.23, 0.04, tube);
  const style = createInkMaterial();
  const shell = new T.Mesh(batch.build(), style.material);
  shell.name = 'Studio exterior';
  return { shell, setRole: style.setRole };
}
