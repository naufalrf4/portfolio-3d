import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createDisplay } from './terminal-model-screen.js';

const halfPi = Math.PI / 2;
const origin = [0, 0, 0];

// Keep moving assemblies independent, but submit each static finish once.
export function assembly(parent, interactive = false, compact = false) {
  const group = new T.Group();
  parent.add(group);
  const finishes = new Map();
  const boxes = new Map();
  function add(material, shape, at = origin, rotation = origin) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    if (rotation !== origin)
      geometry.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)));
    geometry.translate(...at);
    if (!finishes.has(material)) finishes.set(material, []);
    finishes.get(material).push(geometry);
  }
  function box(material, size, at, radius = 0, rotation) {
    // Subpixel bevels on the grille, screws and individual keycaps cost 9× as many triangles.
    if (compact && radius < 0.025) radius = 0;
    const key = size.join(',') + ',' + radius;
    if (!boxes.has(key)) {
      boxes.set(
        key,
        radius
          ? new RoundedBoxGeometry(...size, radius > 0.06 && !compact ? 2 : 1, radius)
          : new T.BoxGeometry(...size).toNonIndexed()
      );
    }
    add(material, new T.BufferGeometry().copy(boxes.get(key)), at, rotation);
  }
  function disc(material, radius, depth, at, rotation = [halfPi, 0, 0]) {
    add(
      material,
      new T.CylinderGeometry(radius, radius, depth, radius > 0.1 ? 32 : 10),
      at,
      rotation
    );
  }
  function cable(material, radius, points) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(material, new T.TubeGeometry(curve, points.length * 4, radius, 8));
  }
  function build() {
    for (const [material, shapes] of finishes) {
      const merged = new T.BufferGeometry();
      for (const key of ['position', 'normal', 'uv']) {
        const arrays = shapes.map((shape) => shape.attributes[key].array);
        const data = new Float32Array(arrays.reduce((sum, a) => sum + a.length, 0));
        let offset = 0;
        for (const a of arrays) {
          data.set(a, offset);
          offset += a.length;
        }
        merged.setAttribute(key, new T.BufferAttribute(data, key === 'uv' ? 2 : 3));
      }
      const mesh = new T.Mesh(merged, material);
      mesh.castShadow = !material.emissiveMap;
      mesh.receiveShadow = true;
      if (interactive) mesh.userData.action = 'next';
      group.add(mesh);
    }
    finishes.clear();
    boxes.clear();
  }
  return { group, add, box, disc, cable, build };
}

// The same seeded grain drives pigment, microsurface roughness and its tangent-space relief.
function finishMaps(size) {
  const samples = size * size;
  let seed = 2797;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const height = new Float32Array(samples);
  for (let i = 0; i < samples; i++) height[i] = random();
  for (let i = 0; i < 70; i++) {
    const start = Math.floor(random() * samples);
    const length = 4 + random() * 45;
    for (let j = 0; j < length; j++) height[(start + j) % samples] -= 0.8;
  }
  const grain = new Uint8Array(samples * 4);
  const relief = new Uint8Array(samples * 4);
  for (let i = 0; i < samples; i++) {
    const c = 227 + height[i] * 28;
    const dx = height[i] - height[(i + 1) % samples];
    const dy = height[i] - height[(i + size) % samples];
    const offset = i * 4;
    grain[offset] = grain[offset + 1] = grain[offset + 2] = c;
    grain[offset + 3] = 255;
    relief[offset] = 128 + dx * 46;
    relief[offset + 1] = 128 + dy * 46;
    relief[offset + 2] = relief[offset + 3] = 255;
  }
  function map(data) {
    const texture = new T.DataTexture(data, size, size);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.magFilter = T.LinearFilter;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }
  return { pigment: map(grain), normal: map(relief) };
}

function printLabel(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  draw(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function terminalGlass(compact) {
  const geometry = new T.PlaneGeometry(2.24, 1.71, compact ? 24 : 42, compact ? 18 : 32);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i);
    const dx = Math.max(Math.abs(x) - 0.9, 0);
    const dy = Math.max(Math.abs(y) - 0.635, 0);
    const inset = Math.max(0, 1 - 0.22 / Math.hypot(dx, dy));
    const bulge = 0.085 * (1 - (x / 1.12) ** 2) * (1 - (y / 0.855) ** 2);
    vertices.setXYZ(i, x - Math.sign(x) * dx * inset, y - Math.sign(y) * dy * inset, bulge);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createTerminal({ invalidate, compact }) {
  const root = new T.Group();
  root.name = 'nau / portable terminal';
  const display = createDisplay(compact, invalidate);
  const { pigment, normal } = finishMaps(compact ? 128 : 256);
  const materials = new Set();
  function finish(color, roughness, metalness = 0, detail = {}) {
    const material = new T.MeshStandardMaterial({ color, roughness, metalness, ...detail });
    materials.add(material);
    return material;
  }
  const coat = {
    map: pigment,
    normalMap: normal,
    roughnessMap: pigment,
    normalScale: new T.Vector2(0.43, 0.43),
  };
  const shell = finish(0xffe8c1, 0.56, 0.1, coat);
  const accent = finish(0xff4836, 0.34, 0.3, coat);
  const ink = finish(0x151421, 0.5, 0.28, coat);
  const rubber = finish(0x090a13, 0.88);
  const alloy = finish(0x989da7, 0.31, 0.86, coat);
  const brass = finish(0xde8b37, 0.28, 0.72);
  const board = finish(0x105a57, 0.42, 0.28);
  const led = finish(0x83ffff, 0.26, 0.08, { emissive: 0x50ffff, emissiveIntensity: 2.4 });
  const glass = finish(0x191b21, 0.23, 0.11, {
    emissive: 0xffffff,
    emissiveIntensity: 1.29,
    emissiveMap: display.texture,
    envMapIntensity: 0.46,
  });
  const logo = printLabel((ctx) => {
    ctx.fillStyle = '#0c0c14';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#ffefce';
    ctx.font = 'italic 900 131px monospace';
    ctx.fillText('~/nau', 48, 121);
  });
  const sticker = printLabel((ctx) => {
    ctx.fillStyle = '#f9d754';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#16131d';
    ctx.font = '92px Cover, sans-serif';
    ctx.fillText('NAU / 01', 16, 105);
    for (let x = 302; x < 485; x += 11) ctx.fillRect(x, 24, x % 3 === 0 ? 8 : 4, 106);
  });
  const badge = finish(0xffffff, 0.51, 0.08, { map: logo });
  const serial = finish(0xffffff, 0.6, 0.06, { map: sticker });

  const chassis = assembly(root, false, compact);
  const back = assembly(root, false, compact);
  const front = assembly(root, false, compact);
  const controls = assembly(front.group, true, compact);
  const base = assembly(root, false, compact);
  const keys = assembly(base.group, true, compact);
  const switches = assembly(keys.group, true, compact);

  // A ribbed inner chassis remains grounded when the shell separates for inspection.
  chassis.box(ink, [3.26, 2.62, 0.86], [0, 1.5, -0.005], 0.145);
  chassis.box(rubber, [3.26, 0.24, 1.6], [0, 0.23, -0.17], 0.08);
  for (const x of [-1.35, 1.35])
    for (const z of [-0.76, 0.42]) chassis.box(rubber, [0.41, 0.16, 0.37], [x, 0.08, z], 0.042);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++)
      chassis.box(alloy, [0.07, 0.047, 0.47], [side * 1.626, 0.72 + i * 0.128, -0.035], 0.012);
    chassis.box(accent, [0.085, 0.115, 0.48], [side * 1.63, 2.52, -0.04], 0.024);
    chassis.box(ink, [0.28, 0.4, 0.38], [side * 0.86, 3.0, -0.025], 0.058);
    chassis.disc(alloy, 0.084, 0.035, [side * 0.865, 3.01, 0.172]);
    chassis.box(accent, [0.1, 0.022, 0.018], [side * 0.865, 3.01, 0.194]);
  }
  chassis.box(ink, [2.0, 0.22, 0.38], [0, 3.24, -0.025], 0.09);
  chassis.box(accent, [1.48, 0.238, 0.392], [0, 3.238, -0.025], 0.08);
  for (let i = 0; i < 12; i++)
    chassis.box(rubber, [0.035, 0.012, 0.265], [-0.55 + 0.1 * i, 3.358, -0.025], 0.005);
  for (const side of [-1, 1]) {
    chassis.box(board, [2.94, 2.28, 0.095], [0, 1.53, side * 0.49], 0.025);
    for (const x of [-1.44, 1.44])
      for (const y of [0.54, 2.51]) chassis.disc(brass, 0.068, 0.33, [x, y, side * 0.55]);
    for (let i = 0; i < 13; i++)
      chassis.box(brass, [0.07, 0.012, 0.31], [-0.59 + i * 0.1, 2.676, side * 0.52]);
  }

  // Rear service plate, power brick, heatsink, recessed ports and cable strain reliefs.
  back.box(accent, [3.37, 2.72, 0.87], [0, 1.51, -0.734], 0.162);
  back.box(ink, [2.98, 2.28, 0.19], [0, 1.53, -1.171], 0.114);
  back.box(shell, [1.85, 1.71, 0.18], [0.37, 1.67, -1.27], 0.12);
  for (let i = 0; i < 11; i++)
    back.box(rubber, [0.055, 0.93, 0.03], [-0.28 + i * 0.13, 1.83, -1.36], 0.014);
  for (let i = 0; i < 5; i++)
    back.box(ink, [1.18, 0.05, 0.04], [0.375, 1.57 + i * 0.13, -1.37], 0.016);
  back.add(serial, new T.PlaneGeometry(0.88, 0.275), [0.41, 1.08, -1.364], [0, Math.PI, 0]);
  for (const x of [-1.23, 1.23])
    for (const y of [0.585, 2.45]) back.disc(alloy, 0.065, 0.048, [x, y, -1.273]);
  for (let i = 0; i < 6; i++)
    back.box(alloy, [0.46, 0.072, 0.11], [-0.918, 1.56 + i * 0.135, -1.276], 0.01);
  back.box(rubber, [0.51, 0.44, 0.12], [-0.93, 1.01, -1.276], 0.048);
  back.disc(alloy, 0.164, 0.09, [-0.93, 1.01, -1.366]);
  back.disc(ink, 0.105, 0.09, [-0.93, 1.01, -1.397]);
  for (const side of [-1, 1]) {
    back.box(ink, [0.048, 1.55, 0.48], [1.685 * side, 1.44, -0.737], 0.021);
    for (let i = 0; i < 9; i++)
      back.box(accent, [0.057, 0.084, 0.475], [side * 1.701, 0.803 + 0.16 * i, -0.735], 0.014);
    back.add(
      serial,
      new T.PlaneGeometry(0.51, 0.16),
      [side * 1.688, 2.421, -0.735],
      [0, side * halfPi, 0]
    );
    for (let i = 0; i < 9; i++)
      back.box(rubber, [0.053, 0.018, 0.46], [side * (0.31 + i * 0.125), 2.872, -0.749], 0.008);
  }

  // The display has actual curved glass inside two nested gaskets.
  front.box(shell, [3.4, 2.76, 0.56], [0, 1.51, 0.468], 0.152);
  front.box(ink, [2.594, 2.088, 0.198], [-0.271, 1.663, 0.757], 0.097);
  front.box(rubber, [2.428, 1.942, 0.14], [-0.271, 1.663, 0.826], 0.067);
  controls.add(glass, terminalGlass(compact), [-0.271, 1.663, 0.9]);
  front.add(badge, new T.PlaneGeometry(0.804, 0.251), [-1.076, 0.421, 0.751]);
  front.box(ink, [0.984, 0.105, 0.022], [0.09, 0.425, 0.749], 0.01);
  front.box(accent, [0.24, 0.047, 0.02], [0.38, 0.425, 0.762], 0.01);
  for (let i = 0; i < 6; i++)
    front.box(ink, [0.05, 0.17, 0.025], [0.75 + i * 0.115, 0.42, 0.75], 0.012, [0, 0, -0.42]);
  for (const x of [-1.49, 1.49]) {
    front.disc(alloy, 0.051, 0.032, [x, 0.39, 0.751]);
    front.box(ink, [0.065, 0.014, 0.01], [x, 0.39, 0.769], 0, [0, 0, 0.7]);
  }

  controls.box(ink, [0.474, 2.047, 0.084], [1.342, 1.666, 0.76], 0.042);
  for (const y of [2.37, 1.884]) {
    controls.disc(alloy, 0.198, 0.07, [1.342, y, 0.819]);
    controls.disc(rubber, 0.169, 0.141, [1.342, y, 0.907]);
    controls.disc(y > 2 ? accent : shell, 0.128, 0.038, [1.342, y, 0.979]);
    controls.box(ink, [0.028, 0.118, 0.021], [1.342, y + 0.036, 1.0], 0.008, [
      0,
      0,
      y > 2 ? -0.58 : 0.74,
    ]);
  }
  for (let i = 0; i < 6; i++)
    controls.box(alloy, [0.306, 0.028, 0.028], [1.342, 1.183 + i * 0.077, 0.804], 0.01);
  controls.box(accent, [0.319, 0.262, 0.114], [1.342, 0.914, 0.846], 0.043);
  controls.box(led, [0.19, 0.049, 0.018], [1.342, 0.922, 0.906], 0.007);
  for (const side of [-1, 1]) {
    front.box(ink, [0.04, 0.603, 0.255], [1.7 * side, 2.19, 0.463], 0.018);
    front.box(accent, [0.043, 0.46, 0.175], [1.722 * side, 2.19, 0.463], 0.017);
    front.disc(alloy, 0.085, 0.05, [1.722 * side, 1.26, 0.451], [0, 0, halfPi]);
  }

  // The plug follows the moving faceplate while the keyboard end stays fixed.
  const cables = [-1, 1].map((side) => {
    function loop(offset) {
      const curve = new T.CatmullRomCurve3(
        [
          [1.74, 1.26, 0.451 + offset],
          [1.83, 1.22, 0.46 + offset],
          [1.83, 0.83, 0.53 + offset],
          [1.804, 0.48, 0.87 + offset * 0.68],
          [1.775, 0.29, 1.12 + offset * 0.29],
          [1.595, 0.24, 1.17],
        ].map(([x, y, z]) => new T.Vector3(side * x, y, z))
      );
      return new T.TubeGeometry(curve, 24, 0.044, 8);
    }
    const closed = loop(0),
      open = loop(0.38);
    closed.morphAttributes.position = [open.attributes.position];
    closed.morphAttributes.normal = [open.attributes.normal];
    const cable = new T.Mesh(closed, side > 0 ? accent : rubber);
    root.add(cable);
    return cable;
  });

  // The key bed slopes towards the user. Dark switches stay put in inspection mode.
  base.group.position.set(0, 0.179, 1.33);
  base.group.rotation.x = 0.124;
  base.box(rubber, [3.28, 0.186, 1.3], [0, 0, 0], 0.072);
  base.box(shell, [3.25, 0.139, 1.29], [0, 0.038, 0], 0.062);
  base.box(ink, [3.063, 0.054, 1.095], [0, 0.115, 0], 0.025);
  for (let row = 0; row < 5; row++) {
    const z = (row - 2) * 0.207;
    for (let col = 0; col < 14; col++) {
      if (row === 4 && col > 3 && col < 10) continue;
      const space = row === 4 && col === 3;
      const width = space ? 1.441 : 0.181;
      const x = (col - 6.5) * 0.21 + (space ? 0.63 : 0);
      const hot = (row === 0 && col === 0) || (col === 13 && row >= 2) || space;
      const key = hot ? switches : keys;
      const dark = row === 0 || col === 0 || col === 13 || row === 4;
      base.box(rubber, [width * 0.82, 0.076, 0.141], [x, 0.16, z]);
      key.box(hot ? accent : dark ? alloy : shell, [width, 0.096, 0.174], [x, 0.209, z], 0.022);
      if (!space)
        key.box(dark ? rubber : ink, [0.042, 0.005, 0.012], [x - 0.033, 0.258, z - 0.034]);
    }
  }
  for (const part of [chassis, back, front, controls, base, keys, switches]) part.build();
  return {
    root,
    shortcut: display.shortcut,
    setRole(role) {
      const index = role.id;
      const { primary, secondary } = role;
      accent.color.set(primary);
      led.color.set(secondary);
      led.emissive.set(secondary);
      display.select(index, primary, secondary);
      invalidate();
    },
    update(_timeSeconds, pulse, inspect = 0) {
      front.group.position.z = 0.38 * inspect;
      back.group.position.z = -0.32 * inspect;
      for (const cable of cables) cable.morphTargetInfluences[0] = inspect;
      keys.group.position.y = 0.1 * inspect;
      switches.group.position.y = -0.05 * pulse;
      led.emissiveIntensity = 2.4 + pulse * 3.5;
      glass.emissiveIntensity = 1.29 + pulse * 0.8;
    },
    dispose() {
      root.traverse((mesh) => mesh.geometry?.dispose());
      for (const material of materials) material.dispose();
      for (const texture of [pigment, normal, logo, sticker]) texture.dispose();
      display.dispose();
    },
  };
}
