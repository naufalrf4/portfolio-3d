// Street-level detail for the gap under a roof. Anchor the block once at the
// ledge, in world metres. The camera and the pilot can then move independently.
import * as T from 'three';
import { beacon, createInkBatch, createInkMaterial, ink, neon, rim } from '../environment/city.js';

const { smoothstep } = T.MathUtils;
const steel = [0.32, 0.017, 0.022, 0.028],
  ivory = [0.08, 0.01, 0.01, 0.41],
  amber = [0.11, 0.32, 0.04, 0.087];
const asphalt = [0.94, 0.012, 0.012, 0.008],
  paving = [0.77, 0.015, 0.021, 0.032];
const lamp = [0, 0.05, 0.34, 1.64];
function mark(batch, x, z, w, d, color, h = 0.017) {
  batch.quad(
    [x - w / 2, h, z + d / 2],
    [x + w / 2, h, z + d / 2],
    [x + w / 2, h, z - d / 2],
    [x - w / 2, h, z - d / 2],
    color
  );
}

function street(compact) {
  const b = createInkBatch();
  // A 6.5 m two-lane carriageway. The impact point is on the service
  // pavement; passing vehicles stay clear even with maximum lateral input.
  mark(b, 0, -7, 66, 54, asphalt, 0);
  for (let i = -7; i <= 7; i++) {
    for (let j = 0; j < 5; j++) {
      const x = i * 1.35,
        z = -1.8 + j * 1.31;
      mark(b, x, z, 1.334, 1.291, (i + j) % 4 === 0 ? steel : paving, 0.006);
      if (!compact) mark(b, x + 0.59, z - 0.56, 0.05, 0.05, ink, 0.008);
    }
    mark(b, i * 1.45, -5.76, 0.83, 0.063, ivory);
    mark(b, i * 1.41, -2.478, 1.386, 0.182, i % 2 === 0 ? amber : ink);
    mark(b, i * 1.41, -9.035, 1.386, 0.182, i % 2 === 0 ? amber : ink);
  }
  for (let i = 0; i < 11; i++) mark(b, -3.06, -2.98 - i * 0.56, 1.97, 0.255, ivory);
  for (const sign of [-1, 1]) {
    mark(b, sign * 1.94, -1.31, 0.67, 0.42, ink);
    for (let j = 0; j < 6; j++)
      mark(b, sign * 1.94 - 0.264 + j * 0.101, -1.31, 0.04, 0.35, steel, 0.019);
    for (const x of [sign * 3.4, sign * 7.68]) {
      b.block(x, 0, -1.865, 0.343, 0.17, 0.343, steel);
      b.block(x, 0.17, -1.974, 0.116, 4.153, 0.116, ink);
      b.block(x, 4.297, -1.97, 0.149, 0.12, 1.52, steel);
      b.block(x, 4.21, -2.684, 0.357, 0.149, 0.82, lamp);
      b.block(x, 0.55, -1.945, 0.164, 0.221, 0.164, beacon);
      if (Math.abs(x) < 4) {
        b.block(x, 1.93, -1.853, 0.377, 0.87, 0.31, ink);
        for (let light = 0; light < 3; light++)
          b.banner(
            x - 0.096,
            2.043 + light * 0.245,
            -1.837,
            0.192,
            0.143,
            light === 0 ? neon : rim
          );
      }
    }
    // Side walls continue the silhouette of the buildings overhead. Storey
    // heights, fire escapes and air ducts provide a scale cue on the way down.
    for (let i = 0; i < 4; i++) {
      const x = sign * (5.43 + i * 0.126),
        z = 4.2 - i * 4.65;
      // The taxis pass beneath the two middle bays of the viaduct.
      const base = i === 1 || i === 2 ? 3.18 : 0;
      b.block(x, base, z, 2.86, 12.86 - base, 4.62, rim, 0.84);
      if (base) b.block(x, base - 0.28, z, 2.89, 0.28, 4.62, steel);
      for (const h of [2.92, 6.07, 9.22, 12.37]) {
        b.block(x - sign * 1.37, h, z, 0.58, 0.144, 4.61, steel);
        b.block(x - sign * 1.66, h + 0.112, z - 0.152, 0.035, 0.042, 1.83, i % 2 ? beacon : neon);
      }
      b.block(x - sign * 1.62, 0.286, z - 0.89, 0.184, 12.35, 0.184, ink);
    }
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 4.13,
      z = -10.15 - Math.abs(i % 3) * 0.47;
    b.block(x, 0, z, 4.095, 11.3 + Math.abs(i % 3) * 1.87, 4.26, steel, 0.73);
    b.block(x, 0, z + 0.062, 3.877, 3.3, 0.073, ink);
    b.block(x, 2.62, z + 0.81, 3.968, 0.25, 1.21, i % 2 ? beacon : neon);
    b.banner(x - 1.78, 0.25, z + 0.085, 3.55, 1.987, rim);
    for (let j = 0; j < 7; j++) b.banner(x - 1.71, 0.29 + j * 0.27, z + 0.094, 3.42, 0.039, steel);
    b.block(x + 1.815, 3.45, z + 0.35, 0.531, 2.83, 0.396, ink);
    for (let j = 0; j < 6; j++)
      b.banner(x + 1.647, 3.65 + j * 0.4, z + 0.362, 0.321, 0.18, j % 3 ? neon : lamp);
  }
  return b.build();
}

// Wheels, raked windscreen, rocker panel, lamps and a painted roof beacon.
// One car mesh is instanced in opposing lanes and only advances with the world.
function taxi() {
  const b = createInkBatch();
  b.block(0, 0.231, 0.865, 4.136, 0.542, 1.73, amber);
  b.block(0, 0.214, 0.891, 4.209, 0.116, 1.774, ink);
  b.block(-0.132, 1.322, 0.694, 1.797, 0.105, 1.388, steel);
  b.block(-0.15, 1.427, 0.283, 0.6, 0.16, 0.566, lamp);
  for (const s of [-1, 1]) {
    const z = s * 0.798;
    b.quad(
      [-1.463, 0.774, z],
      [1.382, 0.774, z],
      [0.739, 1.339, z * 0.86],
      [-0.967, 1.339, z * 0.86],
      ink
    );
    const edge = s > 0 ? 1.382 : -1.463,
      roof = s > 0 ? 0.739 : -0.967;
    b.quad(
      [edge, 0.774, z],
      [edge, 0.774, -z],
      [roof, 1.339, -z * 0.86],
      [roof, 1.339, z * 0.86],
      steel
    );
    b.block(-0.114, 0.778, z + 0.02, 0.085, 0.55, 0.124, rim);
    b.block(0.067, 0.531, z + 0.095, 3.614, 0.051, 0.176, neon);
    b.block(2.103, 0.496, s * 0.588 + 0.155, 0.136, 0.129, 0.31, lamp);
    b.block(-2.084, 0.514, s * 0.596 + 0.148, 0.074, 0.144, 0.296, beacon);
    for (const x of [-1.321, 1.352]) {
      for (let k = 0; k < 10; k++) {
        const corner = (n, r) => [
          x + r * Math.sin((n * Math.PI) / 5),
          0.341 + r * Math.cos((n * Math.PI) / 5),
          s * 0.915,
        ];
        b.quad(corner(k, 0.337), corner(k + 1, 0.337), corner(k + 1, 0.161), corner(k, 0.161), ink);
        b.quad(corner(k, 0.16), corner(k + 1, 0.16), corner(k + 1, 0), corner(k, 0), steel);
      }
    }
  }
  mark(b, 0, 0, 4.28, 1.79, ink, 0.041);
  return b.build();
}

function valley(index, compact) {
  const b = createInkBatch(),
    woodland = index === 4;
  mark(b, 0, -5, 66, 54, woodland ? [0.36, 0.047, 0.072, 0.022] : [0.45, 0.123, 0.07, 0.13], 0);
  const n = compact ? 48 : 95;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      r = 2.3 + Math.abs(Math.sin(i * 0.331)) * 9.42;
    const x = r * Math.cos(a),
      z = r * Math.sin(a) - 1;
    if (z > -0.5 && Math.abs(x) < 3.1) continue;
    const h = (woodland ? 1.51 : 0.51) + (i % 7) * 0.637;
    const col = woodland ? [0.12, 0.035, 0.14, 0.025] : [0.18, 0.25, 0.19, 0.053];
    const tip = [x + 0.17, h, z];
    const ring = (j) => [x + 0.53 * Math.cos(j), 0, z + 0.53 * Math.sin(j)];
    for (let j = 0; j < 6; j++) {
      const p = ring((j * Math.PI) / 3),
        q = ring(((j + 1) * Math.PI) / 3);
      b.quad(p, q, tip, tip, j % 2 ? col : rim);
    }
    b.block(x, 0.075, z, 0.067, 0.196, 0.067, i % 3 ? neon : beacon);
  }
  return b.build();
}

export function createDescent({ compact }) {
  const root = new T.Group();
  root.name = 'Street level';
  root.visible = false;
  const style = createInkMaterial();
  const sites = new Map();
  const road = new T.Mesh(street(compact), style.material);
  road.name = 'Landing pavement';
  sites.set(0, road.geometry);
  // The city ink shader is for static buildings. StandardMaterial applies
  // each car's instance transform; only its paint needs rebaking on a switch.
  const body = taxi();
  const colors = new T.BufferAttribute(new Float32Array(body.attributes.position.count * 3), 3);
  body.setAttribute('color', colors);
  const vehiclePaint = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.21,
    side: T.DoubleSide,
  });
  const traffic = new T.InstancedMesh(body, vehiclePaint, compact ? 4 : 6);
  traffic.name = 'Street taxis';
  traffic.frustumCulled = false;
  traffic.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const m = new T.Matrix4(),
    eye = new T.Vector3(),
    focus = new T.Vector3();
  root.add(road, traffic);
  let current = null,
    yaw = 0;
  function setRole(role) {
    const index = role.id;
    style.setRole(role);
    const key = index >= 4 ? index : 0;
    if (!sites.has(key)) sites.set(key, valley(key, compact));
    road.geometry = sites.get(key);
    traffic.visible = !key;
    const primary = new T.Color(role.primary),
      secondary = new T.Color(role.secondary);
    const paint = body.attributes.paint;
    for (let i = 0; i < colors.count; i++) {
      const shade = paint.getX(i),
        a = paint.getY(i),
        b = paint.getZ(i),
        light = paint.getW(i);
      colors.setXYZ(
        i,
        0.048 * shade + a * primary.r + b * secondary.r + light,
        0.021 * shade + a * primary.g + b * secondary.g + light,
        0.105 * shade + a * primary.b + b * secondary.b + light
      );
    }
    colors.needsUpdate = true;
  }
  function update(view, aim, state, time, reduced, portrait) {
    const f = state.falling;
    if (!f) {
      current = null;
      root.visible = false;
      return;
    }
    if (current !== f) {
      current = f;
      yaw = Math.atan2(view.position.x - state.x, view.position.z - state.z);
      root.rotation.y = yaw;
      root.position.set(f.x, f.floorY, f.z);
    }
    const contact = f.phase === 'impact';
    const fall = smoothstep(-state.y, 0.05, 8.6);
    const lead = smoothstep(f.elapsed, 0, 0.31);
    const settle = smoothstep(f.impactTime, 0, 0.49);
    const turn = yaw + (reduced ? 0 : f.spin * (0.244 * fall + 0.154 * settle));
    const down = reduced ? 0 : Math.sin(Math.PI * fall);
    const radius = (portrait ? 4.47 : 3.92) + down * 0.46 - 0.58 * settle;
    const height = reduced ? 2.39 : 2.62 + 0.97 * fall + down * 1.58 - settle * 2.11;
    eye.set(state.x + Math.sin(turn) * radius, state.y + height, state.z + Math.cos(turn) * radius);
    focus.set(state.x, state.y + 0.96 - 0.46 * settle - 0.42 * down, state.z);
    view.position.lerp(eye, lead);
    aim.lerp(focus, lead);
    // Look past the deck lip before handing off to the detailed street.
    root.visible = state.y < -0.12;
    if (!root.visible) return;
    style.update(time, contact && !reduced ? Math.max(0, 1 - f.impactTime * 5) : 0);
    if (!traffic.visible) return;
    const clock = reduced ? 0 : time;
    for (let i = 0; i < traffic.count; i++) {
      const s = i % 2 ? 1 : -1;
      const x =
        T.MathUtils.euclideanModulo(
          clock * s * (s > 0 ? 7.54 : 8.3) + Math.floor(i / 2) * 13.08 + i * 1.4 + 18,
          40
        ) - 20;
      m.makeRotationY(s > 0 ? 0 : Math.PI);
      m.setPosition(x, 0, s > 0 ? -4.17 : -7.27);
      traffic.setMatrixAt(i, m);
    }
    traffic.instanceMatrix.needsUpdate = true;
  }
  return {
    root,
    update,
    setRole,
    dispose() {
      for (const geometry of sites.values()) geometry.dispose();
      sites.clear();
      style.material.dispose();
      vehiclePaint.dispose();
      traffic.geometry.dispose();
      traffic.dispose();
      root.clear();
    },
  };
}
