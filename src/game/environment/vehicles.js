import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const pi = Math.PI;
const origin = [0, 0, 0];
const cross = [0, 0, pi / 2];
const along = [pi / 2, 0, 0];
const up = new T.Vector3(0, 1, 0);
const smooth = T.MathUtils.smoothstep;

// Metal, enamel, rubber and backlighting share a draw. The fourth channel
// selects the pilot's paint (positive) or their second ink (negative).
function paint(color, roughness, metalness, light = 0, tint = 0) {
  return { color: new T.Color(color), surface: [roughness, metalness, light, tint] };
}
const rubber = paint(0x101124, 0.76, 0.07);
const graphite = paint(0x28273f, 0.39, 0.68);
const titanium = paint(0x868bad, 0.38, 0.88);
const ceramic = paint(0xf8efe4, 0.3, 0.28);
const enamel = paint(0xf4faff, 0.29, 0.41, 0, 1);
const stripe = paint(0xffeefc, 0.32, 0.34, 0, -1);
const glow = paint(0xffffff, 0.23, 0.32, 2.2, 1);
const hot = paint(0xffffff, 0.21, 0.31, 2.1, -1);
const lamp = paint(0xc8fbff, 0.25, 0.21, 3.5);
const brake = paint(0xff224a, 0.27, 0.23, 2.5);
const smoked = paint(0x254668, 0.14, 0.61, 0.15);
const amber = paint(0xffb955, 0.27, 0.18, 1.7);

// Scratches in the clear coat scatter grazing light. Surface normals are
// sampled from the same relief as the worn pigment and roughness.
function bodyMaterial(compact, inks) {
  const n = compact ? 64 : 128;
  const relief = new Float32Array(n * n);
  let seed = 1731;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < relief.length; i++) relief[i] = random() * 0.19;
  for (let i = 0; i < n * 0.6; i++) {
    const start = Math.floor(random() * relief.length),
      length = 3 + random() * n * 0.2;
    const slope = (random() - 0.5) * 0.53;
    for (let s = 0; s < length; s++) {
      const k = start + s + Math.round(s * slope) * n;
      relief[(k + relief.length) % relief.length] += 0.64 * (1 - s / length);
    }
  }
  const grains = new Uint8Array(n * n * 4),
    normals = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const h = relief[i],
      value = 255 - 66 * h;
    grains.set([value, value, value, 255], i * 4);
    normals.set(
      [
        128 + 68 * (relief[(i + 1) % relief.length] - h),
        128 + 68 * (relief[(i + n) % relief.length] - h),
        255,
        255,
      ],
      i * 4
    );
  }
  const tex = (bytes) => {
    const map = new T.DataTexture(bytes, n, n);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.generateMipmaps = true;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.needsUpdate = true;
    return map;
  };
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    map: tex(grains),
    normalMap: tex(normals),
    normalScale: new T.Vector2(0.65, 0.65),
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.vehicleInk = { value: inks[0] };
    shader.uniforms.vehicleTrim = { value: inks[1] };
    shader.vertexShader =
      'attribute vec4 finish; varying vec4 vFinish;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFinish = finish;'
      );
    shader.fragmentShader =
      'varying vec4 vFinish; uniform vec3 vehicleInk, vehicleTrim;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.), vFinish.w>0. ? vehicleInk : vehicleTrim, abs(vFinish.w));'
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = min(1., vFinish.x + (1.-sampledDiffuseColor.r)*.9);'
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\nmetalnessFactor = vFinish.y;'
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFinish.z;'
        );
  };
  return material;
}

// Shapes are in pilot space, facing +Z. Bake flat panels with independent
// normals and project UVs by the dominant face, at the same scale per metre.
function panels(simple = false) {
  const positions = [],
    normals = [],
    colors = [],
    surface = [],
    uv = [],
    indices = [];
  function add(p, geometry, at = origin, rotation = origin) {
    if (rotation.isQuaternion) geometry.applyQuaternion(rotation);
    else if (rotation !== origin)
      geometry.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)));
    geometry.translate(...at);
    const { position, normal } = geometry.attributes;
    const base = positions.length / 3;
    for (let j = 0; j < position.count; j++) {
      const x = position.getX(j),
        y = position.getY(j),
        z = position.getZ(j);
      const a = normal.getX(j),
        b = normal.getY(j),
        c = normal.getZ(j);
      positions.push(x, y, z);
      normals.push(a, b, c);
      colors.push(p.color.r, p.color.g, p.color.b);
      surface.push(...p.surface);
      const top = Math.abs(b) > 0.65;
      uv.push((Math.abs(a) > 0.65 ? z : x) * 1.1, (top ? z : y) * 1.1);
    }
    if (geometry.index) for (const index of geometry.index.array) indices.push(index + base);
    else for (let j = 0; j < position.count; j++) indices.push(j + base);
    geometry.dispose();
  }
  function box(p, size, at, r = 0, rotation) {
    add(
      p,
      !simple && r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size),
      at,
      rotation
    );
  }
  function drum(p, radius, depth, at, rotation = along) {
    add(
      p,
      new T.CylinderGeometry(radius, radius, depth, simple ? 8 : radius > 0.095 ? 20 : 10),
      at,
      rotation
    );
  }
  function rod(p, radius, start, end) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end);
    const direction = b.clone().sub(a);
    drum(
      p,
      radius,
      direction.length(),
      a.lerp(b, 0.5).toArray(),
      new T.Quaternion().setFromUnitVectors(up, direction.normalize())
    );
  }
  // Bent sheet metal. Each row is [z, half width, lower y, upper y, centre x].
  function shell(p, rows) {
    const vertices = [];
    let prev;
    for (const [z, w, b, t, x = 0] of rows) {
      const r = Math.min(w * 0.4, (t - b) * 0.26);
      const ring = [
        [w - r, b],
        [w, b + r],
        [w, t - r],
        [w - r, t],
        [-w + r, t],
        [-w, t - r],
        [-w, b + r],
        [-w + r, b],
      ].map(([a, h]) => [x + a, h, z]);
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) % 8;
        if (prev)
          vertices.push(...prev[j], ...prev[k], ...ring[j], ...ring[j], ...prev[k], ...ring[k]);
        else vertices.push(x, (b + t) / 2, z, ...ring[k], ...ring[j]);
        if (z === rows[rows.length - 1][0])
          vertices.push(x, (b + t) / 2, z, ...ring[j], ...ring[k]);
      }
      prev = ring;
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    shape.computeVertexNormals();
    add(p, shape);
  }
  function build() {
    const g = new T.BufferGeometry();
    for (const [name, values, width] of [
      ['position', positions, 3],
      ['normal', normals, 3],
      ['color', colors, 3],
      ['uv', uv, 2],
      ['finish', surface, 4],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(values, width));
    g.setIndex(indices);
    return g;
  }
  return { add, box, drum, rod, shell, build };
}

function attach(group, name, geometry, material) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// Twin ribbons converge behind the two nozzles. The end has zero alpha,
// so even a short deceleration can leave a soft taper without a particle sim.
function exhaust(parent, ink) {
  const vertices = [],
    colors = [];
  for (const x of [-0.79, 0.79]) {
    for (let i = 0; i < 12; i++) {
      const start = (2 * pi * i) / 12,
        end = (2 * pi * (i + 1)) / 12;
      for (const [angle, r, z, opacity] of [
        [start, 0.15, 0, 0.48],
        [end, 0.15, 0, 0.48],
        [start, 0.018, -1, 0],
        [start, 0.018, -1, 0],
        [end, 0.15, 0, 0.48],
        [end, 0.018, -1, 0],
      ]) {
        vertices.push(x + r * Math.sin(angle), 0.29 + r * Math.cos(angle), z);
        colors.push(1, 1, 1, opacity);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
  material.color = ink;
  material.forceSinglePass = true;
  const jets = attach(parent, 'Byte / ion wake', g, material);
  jets.position.z = -1.575;
  return jets;
}

function racer(material, ink, compact) {
  const group = new T.Group();
  group.name = 'Byte / open cockpit';
  const { add, box, drum, rod, shell, build } = panels(compact);
  // Keel and recessed footwell, bucket seat and the steering column.
  shell(graphite, [
    [-1.48, 0.61, -0.03, 0.45],
    [-0.54, 0.83, -0.31, 0.05],
    [0.7, 0.84, -0.29, 0.015],
    [1.69, 0.68, -0.04, 0.21],
    [1.83, 0.44, 0.06, 0.19],
  ]);
  box(rubber, [0.78, 0.04, 0.94], [0, 0.003, 0.24], 0.018);
  box(titanium, [0.5, 0.55, 0.38], [0, 0.23, -0.065], 0.04);
  box(rubber, [0.57, 0.145, 0.48], [0, 0.503, -0.013], 0.046);
  box(rubber, [0.61, 0.68, 0.14], [0, 0.822, -0.197], 0.05, [-0.135, 0, 0]);
  shell(enamel, [
    [-1.48, 0.42, 0.015, 0.49],
    [-0.75, 0.51, 0.02, 0.78],
    [-0.34, 0.42, 0.04, 0.98],
    [-0.255, 0.32, 0.035, 1.046],
  ]);
  shell(ceramic, [
    [0.63, 0.45, 0.012, 0.817],
    [0.85, 0.58, -0.01, 0.756],
    [1.51, 0.7, 0.045, 0.455],
    [1.795, 0.476, 0.176, 0.335],
  ]);
  shell(graphite, [
    [0.636, 0.125, 0.18, 0.824],
    [0.852, 0.103, 0.25, 0.769],
    [1.513, 0.063, 0.2, 0.465],
    [1.801, 0.036, 0.215, 0.343],
  ]);
  box(graphite, [0.8, 0.215, 0.22], [0, 0.74, 0.663], 0.035, [-0.25, 0, 0]);
  box(glow, [0.29, 0.052, 0.012], [0, 0.786, 0.536], 0, [-0.25, 0, 0]);
  rod(titanium, 0.033, [0, 0.745, 0.704], [0, 0.974, 0.523]);
  add(
    rubber,
    new T.TorusGeometry(0.165, 0.026, compact ? 5 : 8, 28),
    [0, 0.974, 0.523],
    [-0.23, 0, 0]
  );
  drum(graphite, 0.061, 0.054, [0, 0.974, 0.523]);
  drum(hot, 0.029, 0.009, [0, 0.974, 0.493]);
  for (const s of [-1, 1]) {
    rod(titanium, 0.013, [0, 0.974, 0.523], [s * 0.158, 0.967, 0.524]);
    box(enamel, [0.123, 0.671, 0.21], [s * 0.295, 0.794, -0.154], 0.04, [-0.15, 0, -s * 0.06]);
    box(titanium, [0.148, 0.07, 0.24], [s * 0.18, 0.064, 0.552], 0.017, [0.49, 0, 0]);
    // Air intake, swept front fender and engine nacelle.
    shell(graphite, [
      [-1.49, 0.283, -0.025, 0.624, s * 0.79],
      [-0.65, 0.33, -0.113, 0.805, s * 0.772],
      [0.15, 0.35, -0.15, 0.589, s * 0.718],
      [1.37, 0.302, -0.068, 0.425, s * 0.727],
      [1.66, 0.185, 0.024, 0.317, s * 0.796],
    ]);
    shell(enamel, [
      [-0.62, 0.289, 0.18, 0.743, s * 0.746],
      [0.11, 0.317, 0.12, 0.629, s * 0.765],
      [0.87, 0.343, 0.104, 0.584, s * 0.785],
      [1.616, 0.242, 0.155, 0.43, s * 0.86],
      [1.76, 0.168, 0.222, 0.353, s * 0.836],
    ]);
    shell(ceramic, [
      [-1.39, 0.298, 0.203, 0.61, s * 0.795],
      [-1.092, 0.317, 0.13, 0.778, s * 0.777],
      [-0.54, 0.337, 0.13, 0.875, s * 0.775],
      [-0.359, 0.3, 0.253, 0.76, s * 0.744],
    ]);
    shell(stripe, [
      [-1.38, 0.049, 0.41, 0.623, s * 0.662],
      [-1.095, 0.058, 0.42, 0.79, s * 0.646],
      [-0.539, 0.056, 0.449, 0.888, s * 0.63],
      [-0.35, 0.044, 0.39, 0.768, s * 0.64],
    ]);
    box(graphite, [0.49, 0.143, 0.084], [s * 0.828, 0.295, 1.714], 0.022);
    box(lamp, [0.4, 0.055, 0.029], [s * 0.828, 0.305, 1.76], 0.014);
    box(hot, [0.102, 0.045, 0.032], [s * 0.99, 0.213, 1.737]);
    box(graphite, [0.353, 0.071, 0.458], [s * 0.855, 0.01, 1.52], 0.02, [0.07, s * 0.16, 0]);
    box(stripe, [0.345, 0.042, 0.352], [s * 0.887, 0.06, 1.58], 0.01, [0.07, s * 0.16, 0]);
    rod(glow, 0.023, [s * 1.044, 0.013, -1.12], [s * 1.007, 0.011, 1.431]);
    rod(stripe, 0.032, [s * 1.077, 0.113, -1.1], [s * 1.103, 0.14, 0.882]);
    rod(graphite, 0.025, [s * 0.63, 0.65, 0.72], [s * 0.881, 0.831, 0.599]);
    box(graphite, [0.234, 0.097, 0.134], [s * 0.901, 0.84, 0.598], 0.04, [0, s * 0.21, 0]);
    box(amber, [0.16, 0.021, 0.026], [s * 0.9, 0.846, 0.669]);
    for (let n = 0; n < 4; n++) {
      box(graphite, [0.207, 0.043, 0.041], [s * 0.835, 0.87 - n * 0.029, -0.607 - n * 0.098], 0, [
        -0.31,
        s * 0.09,
        0,
      ]);
      box(stripe, [0.021, 0.182, 0.04], [s * 1.102, 0.404, 0.347 + n * 0.081], 0, [-0.48, 0, 0]);
    }
    // Nested rings leave a black gap around the luminous turbine core.
    drum(graphite, 0.316, 0.298, [s * 0.79, 0.29, -1.384]);
    drum(titanium, 0.293, 0.04, [s * 0.79, 0.29, -1.54]);
    drum(rubber, 0.252, 0.033, [s * 0.79, 0.29, -1.555]);
    add(glow, new T.TorusGeometry(0.215, 0.022, 5, compact ? 16 : 28), [s * 0.79, 0.29, -1.574]);
    drum(lamp, 0.117, 0.022, [s * 0.79, 0.29, -1.574]);
    for (let j = 0; j < (compact ? 6 : 10); j++) {
      const a = (j * 2 * pi) / (compact ? 6 : 10);
      box(
        titanium,
        [0.015, 0.076, 0.028],
        [s * 0.79 + 0.154 * Math.cos(a), 0.29 + 0.154 * Math.sin(a), -1.574],
        0,
        [0, 0, a + 1.14]
      );
    }
    // Rear wing uprights and the vertical blade end plates.
    rod(titanium, 0.031, [s * 0.526, 0.39, -1.226], [s * 0.702, 0.821, -1.364]);
    shell(stripe, [
      [-1.566, 0.037, 0.661, 0.915, s * 1.026],
      [-1.279, 0.033, 0.698, 0.967, s * 1.026],
      [-1.035, 0.025, 0.707, 0.783, s * 1.026],
    ]);
    rod(titanium, 0.024, [s * 0.584, 0.732, 1.031], [s * 0.491, 1.156, 0.695]);
  }
  box(graphite, [2.02, 0.077, 0.247], [0, 0.816, -1.35], 0.022, [-0.12, 0, 0]);
  box(hot, [1.986, 0.026, 0.027], [0, 0.825, -1.48]);
  box(rubber, [0.999, 0.324, 0.115], [0, 0.245, -1.459], 0.03);
  box(brake, [0.72, 0.039, 0.027], [0, 0.342, -1.527], 0.01);
  for (let j = -3; j <= 3; j++)
    box(titanium, [0.022, 0.16, 0.185], [j * 0.119, 0.087, -1.471], 0, [-0.181, 0, 0]);
  // Brake-light number plate cut into the rear, marked 01.
  box(ceramic, [0.29, 0.126, 0.024], [0, 0.209, -1.526], 0.007);
  for (const x of [-0.082, -0.023, 0.053]) box(graphite, [0.021, 0.085, 0.01], [x, 0.209, -1.542]);
  for (const y of [0.174, 0.245]) box(graphite, [0.075, 0.019, 0.01], [-0.053, y, -1.542]);
  rod(enamel, 0.019, [-0.491, 1.156, 0.695], [0.491, 1.156, 0.695]);
  attach(group, 'Byte / scuffed fairings', build(), material).castShadow = true;
  // Frameless windscreen leans back towards the driver; it stays below the face.
  const windscreen = new T.BufferGeometry();
  windscreen.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-0.584, 0.732, 1.031, 0.584, 0.732, 1.031, 0.491, 1.156, 0.695, -0.491, 1.156, 0.695],
      3
    )
  );
  windscreen.setIndex([0, 1, 2, 0, 2, 3]);
  windscreen.computeVertexNormals();
  const glass = new T.MeshStandardMaterial({
    color: 0x6de1ff,
    roughness: 0.09,
    metalness: 0.36,
    transparent: true,
    opacity: 0.39,
    side: T.DoubleSide,
    depthWrite: false,
  });
  glass.forceSinglePass = true;
  attach(group, 'Byte / glass', windscreen, glass);
  const jets = exhaust(group, ink);
  return { group, jets };
}

function skyRail(material, compact) {
  const group = new T.Group();
  group.name = 'Relay / cable express';
  const cab = panels(compact),
    bogie = panels(compact),
    lift = panels(true),
    track = panels(true);
  cab.shell(graphite, [
    [-0.758, 0.313, -0.131, 0.011],
    [-0.47, 0.407, -0.216, 0.004],
    [0.398, 0.395, -0.186, 0.003],
    [0.699, 0.327, -0.088, 0.043],
  ]);
  cab.box(rubber, [0.57, 0.019, 1.03], [0, 0.013, 0], 0.008);
  cab.box(graphite, [1.157, 0.145, 0.64], [0, 2.263, 0.123], 0.04);
  cab.box(enamel, [1.238, 0.055, 0.737], [0, 2.353, 0.099], 0.016);
  cab.box(hot, [0.933, 0.024, 0.255], [0, 2.188, 0.123]);
  for (const s of [-1, 1]) {
    cab.rod(enamel, 0.037, [s * 0.353, -0.068, -0.441], [s * 0.546, 1.134, -0.346]);
    cab.rod(titanium, 0.03, [s * 0.546, 1.134, -0.346], [s * 0.496, 2.292, -0.158]);
    cab.rod(hot, 0.018, [s * 0.54, 1.129, -0.378], [s * 0.498, 2.266, -0.198]);
    cab.box(stripe, [0.075, 0.09, 1.19], [s * 0.355, -0.048, 0], 0.02);
    cab.box(glow, [0.056, 0.028, 1.05], [s * 0.352, -0.124, -0.041]);
    cab.drum(graphite, 0.092, 0.149, [s * 0.519, 1.136, -0.34], cross);
    cab.drum(hot, 0.066, 0.021, [s * 0.602, 1.136, -0.34], cross);
    cab.rod(stripe, 0.019, [0.22 + s * 0.119, 1.822, 0.463], [0.22 + s * 0.034, 2.098, 0.456]);
    cab.drum(titanium, 0.038, 0.034, [0.22 + s * 0.13, 1.822, 0.463], cross);
    // Two lift straps telescope while the running bogie stays on the beam.
    lift.box(titanium, [0.045, 1, 0.046], [s * 0.379, 0.5, 0.025]);
    lift.box(glow, [0.031, 1, 0.017], [s * 0.379, 0.5, -0.005]);
    bogie.box(enamel, [0.156, 0.35, 0.804], [s * 0.318, -0.125, 0.009], 0.025);
    bogie.box(hot, [0.13, 0.063, 0.805], [s * 0.325, -0.17, 0.012]);
    for (const z of [-0.229, 0.229]) {
      bogie.drum(rubber, 0.157, 0.164, [s * 0.212, 0.01, z], cross);
      bogie.drum(titanium, 0.109, 0.06, [s * 0.393, 0.01, z], cross);
      bogie.drum(glow, 0.065, 0.014, [s * 0.427, 0.01, z], cross);
    }
    track.box(titanium, [0.104, 0.116, 1], [s * 0.148, 0, 0.5]);
    track.box(hot, [0.039, 0.022, 1], [s * 0.184, -0.049, 0.5]);
  }
  cab.rod(titanium, 0.027, [0.22, 2.098, 0.456], [0.22, 2.278, 0.377]);
  cab.rod(rubber, 0.026, [0.084, 1.822, 0.463], [0.356, 1.822, 0.463]);
  cab.box(hot, [0.554, 0.039, 0.033], [0, -0.047, -0.76]);
  bogie.box(graphite, [0.883, 0.154, 0.724], [0, -0.313, 0], 0.04);
  bogie.box(glow, [0.67, 0.025, 0.032], [0, -0.301, -0.37]);
  track.box(graphite, [0.142, 0.19, 1], [0, 0.017, 0.5]);
  track.box(glow, [0.043, 0.049, 1], [0, -0.081, 0.5]);
  const board = attach(group, 'Relay / open carriage', cab.build(), material);
  const carriage = attach(group, 'Relay / magnetic trolley', bogie.build(), material);
  const straps = attach(group, 'Relay / retracting supports', lift.build(), material);
  const rail = attach(group, 'Relay / guide beam', track.build(), material);
  return { group, board, carriage, straps, rail };
}

// Distant traffic has its own lower-detail silhouettes. All vehicles in a
// district instance the same painted mesh, including cabin lights and wakes.
function trafficGeometry(index) {
  const { box, drum, shell, build } = panels(true);
  if (index === 1) {
    shell(graphite, [
      [-1.85, 0.72, -0.169, 0.227],
      [-1.051, 0.901, -0.292, 0.329],
      [1.209, 0.87, -0.24, 0.255],
      [1.97, 0.584, -0.05, 0.188],
    ]);
    shell(smoked, [
      [-1.29, 0.597, 0.234, 0.268],
      [-0.7, 0.573, 0.263, 0.724],
      [0.21, 0.493, 0.254, 0.691],
      [1.193, 0.63, 0.185, 0.249],
    ]);
    box(enamel, [1.032, 0.073, 0.873], [0, 0.71, -0.245]);
    box(hot, [1.77, 0.091, 0.224], [0, 0.452, -1.747]);
    for (const s of [-1, 1]) {
      shell(enamel, [
        [-1.743, 0.173, -0.108, 0.301, s * 0.771],
        [-0.437, 0.206, -0.169, 0.196, s * 0.744],
        [1.691, 0.125, -0.038, 0.275, s * 0.731],
      ]);
      box(hot, [0.026, 0.047, 2.99], [s * 0.943, 0.038, -0.125]);
      box(glow, [0.043, 0.066, 1.128], [s * 0.543, 0.524, -0.26]);
      box(lamp, [0.496, 0.078, 0.087], [s * 0.365, 0.123, 1.914]);
      drum(glow, 0.158, 0.17, [s * 0.602, 0.025, -1.884]);
      box(glow, [0.048, 0.025, 1.97], [s * 0.602, 0.025, -2.936]);
    }
  } else if (index === 2) {
    // A suspended corrugated freight pod with a stubby armoured cab.
    box(graphite, [2.249, 0.432, 5.314], [0, 0.26, 0]);
    box(enamel, [1.923, 1.205, 3.701], [0, -0.399, -0.546]);
    shell(enamel, [
      [1.507, 0.947, -0.323, 1.11],
      [2.258, 0.907, -0.273, 1.119],
      [2.964, 0.652, -0.146, 0.473],
    ]);
    shell(smoked, [
      [1.841, 0.959, 0.496, 0.954],
      [2.355, 0.934, 0.506, 1.045],
      [2.924, 0.687, 0.483, 0.514],
    ]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++)
        box(graphite, [0.049, 1.003, 0.087], [s * 0.969, -0.417, -2.092 + i * 0.49]);
      box(hot, [0.061, 0.105, 3.538], [s * 0.984, -0.651, -0.553]);
      box(glow, [0.067, 0.065, 3.633], [s * 1.136, 0.28, -0.522]);
      box(lamp, [0.443, 0.115, 0.111], [s * 0.427, 0.213, 2.931]);
      for (const z of [-1.644, 1.281]) {
        drum(graphite, 0.484, 0.476, [s * 1.125, 0.433, z], origin);
        drum(glow, 0.453, 0.094, [s * 1.125, 0.179, z], origin);
      }
    }
    box(brake, [1.866, 0.119, 0.097], [0, 0.343, -2.687]);
  } else {
    // Paired coaches with a recessed accordion joint and continuous light rail.
    for (const z of [-2.451, 2.451]) {
      shell(ceramic, [
        [z - 2.382, 0.671, -0.218, 0.449],
        [z - 1.813, 0.898, -0.423, 0.984],
        [z + 1.381, 0.878, -0.428, 0.947],
        [z + 2.311, 0.65, -0.236, 0.431],
      ]);
      box(graphite, [1.529, 0.133, 3.545], [0, 0.963, z - 0.162]);
      for (const s of [-1, 1]) {
        box(graphite, [0.063, 0.421, 3.43], [s * 0.899, 0.515, z - 0.164]);
        box(enamel, [0.075, 0.149, 3.643], [s * 0.876, 0.04, z - 0.16]);
        box(hot, [0.091, 0.056, 3.693], [s * 0.861, -0.148, z - 0.16]);
        for (let i = 0; i < 5; i++)
          box(
            i === 1 ? lamp : glow,
            [0.034, 0.244, 0.529],
            [s * 0.939, 0.523, z - 1.496 + i * 0.668]
          );
      }
    }
    box(graphite, [1.463, 0.676, 0.622], [0, 0.111, 0]);
    box(hot, [0.913, 0.044, 9.421], [0, -0.455, 0]);
    box(lamp, [0.964, 0.12, 0.058], [0, 0.229, 4.77]);
    box(brake, [0.93, 0.112, 0.082], [0, 0.207, -4.84]);
  }
  return build();
}

// Lanes cross the gaps between the published decks, clear of their displays.
// Odd lanes return the other way. Outer lanes stay visible looking east/west.
const lanes = [
  [-18.439, 5.78, 7.13, 3.2],
  [-33.521, 5.97, -5.8, 18],
  [19.74, 4.08, -6.24, 6.2],
  [-48.812, 6.17, 6.73, 4.3],
  [-19.368, 5.45, -5.2, 17.4, true],
  [21.724, 4.586, 6.31, 6, true],
];
function traffic(index, material, compact) {
  const count = compact ? 1 : 2;
  const fleet = new T.InstancedMesh(trafficGeometry(index), material, lanes.length * count);
  fleet.name = ['', 'Byte / sky taxis', 'Fuse / freight', 'Relay / maglev'][index];
  fleet.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const helper = new T.Object3D();
  const span = 64;
  const velocity = [0, 1, 0.63, 1.12][index];
  // The northern lanes cross three footbridges. Give the low-slung freight
  // pods and passenger coaches enough clearance for a boosted jump.
  const clearance = [0, 0, 0.67, 0.16][index];
  fleet.frustumCulled = false;
  function move(seconds) {
    let i = 0;
    for (const [distance, h, speed, offset, side] of lanes) {
      for (let j = 0; j < count; j++) {
        const x =
          T.MathUtils.euclideanModulo(
            seconds * speed * velocity + offset + span * (0.5 + j / count),
            span
          ) -
          span / 2;
        const altitude = h + (!side && distance < 0 ? clearance : 0);
        const y = altitude + Math.sin(seconds * 0.74 + i * 4.9) * 0.137 + (j ? 1.63 : 0);
        if (side) helper.position.set(distance, y, x - 15);
        else helper.position.set(x, y, distance);
        helper.rotation.y = side ? (speed < 0 ? pi : 0) : (Math.sign(speed) * pi) / 2;
        helper.updateMatrix();
        fleet.setMatrixAt(i++, helper.matrix);
      }
    }
    fleet.instanceMatrix.needsUpdate = true;
  }
  return { fleet, move };
}

// The caller owns the frame clock, camera, visibility of the entire group
// and the route. No simulation is run independently of movement.js.
export function createVehicles({ compact = false } = {}) {
  const root = new T.Group();
  root.name = 'Transit';
  const inks = [new T.Color(0x66faff), new T.Color(0xff649e)];
  const material = bodyMaterial(compact, inks);
  const fleets = new Map();
  let disposed = false;
  let car, cable, active;
  function setRole(role) {
    const index = role.id;
    if (disposed) return;
    if (active) active.fleet.visible = false;
    active = null;
    if (index < 1 || index > 3) return;
    inks[0].set(role.primary);
    inks[1].set(role.secondary);
    if (!fleets.has(index)) {
      const built = traffic(index, material, compact);
      root.add(built.fleet);
      fleets.set(index, built);
    }
    active = fleets.get(index);
    active.fleet.visible = true;
    active.move(0);
  }
  function update(state, seconds, reduced) {
    if (disposed) return;
    if (active && !reduced && !state.cyber) active.move(seconds);
    const f = state.flight;
    if (car) car.group.visible = false;
    if (cable) cable.group.visible = false;
    if (!f || state.cyber || (f.via !== 'rail' && f.via !== 'aircar')) return;
    const phase = Math.min(f.t, 1 - f.t);
    const reveal = smooth(phase, 0, 0.19);
    if (reveal < 0.001) return;
    const heading = Math.atan2(f.dx, f.dz);
    if (f.via === 'aircar') {
      if (!car) {
        car = racer(material, inks[0], compact);
        root.add(car.group);
      }
      car.group.visible = true;
      car.group.position.set(state.x, state.y, state.z);
      car.group.rotation.y = heading;
      car.group.scale.setScalar(reveal);
      car.jets.scale.z =
        0.1 + smooth(phase, 0.17, 0.37) * (reduced ? 1 : 1.52 + 0.115 * Math.sin(seconds * 15));
    } else {
      if (!cable) {
        cable = skyRail(material, compact);
        root.add(cable.group);
      }
      const { group, board, carriage, straps, rail } = cable;
      group.visible = true;
      group.position.set(state.x, state.y, state.z);
      group.rotation.y = heading;
      const length = Math.hypot(f.dx, f.dz);
      const along = (state.x - f.x) * Math.sin(heading) + (state.z - f.z) * Math.cos(heading);
      // The fixed guide spans both stops. Only the cable drum pays out as
      // the suspended cabin rises, coasts on the arc and lowers to the dock.
      const beamY = f.height + 2.978 - state.y;
      rail.position.set(0, beamY, -along - 0.68);
      rail.scale.set(reveal, reveal, length + 1.36);
      carriage.position.y = beamY;
      carriage.scale.setScalar(reveal);
      board.scale.setScalar(reveal);
      straps.position.y = 2.365 * reveal;
      straps.scale.set(reveal, beamY - 0.335 * reveal - straps.position.y, reveal);
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    const materials = new Set([material]);
    root.traverse((child) => {
      if (!child.isMesh) return;
      if (child.isInstancedMesh) child.dispose();
      child.geometry.dispose();
      materials.add(child.material);
    });
    for (const m of materials) {
      m.map?.dispose();
      m.normalMap?.dispose();
      m.dispose();
    }
    fleets.clear();
    root.clear();
    car = cable = active = null;
  }
  return { root, setRole, update, dispose };
}
