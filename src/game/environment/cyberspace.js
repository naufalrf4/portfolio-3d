import * as T from 'three';

const tau = Math.PI * 2;
const outline = [
  [-1, -0.71],
  [-0.71, -1],
  [0.71, -1],
  [1, -0.71],
  [1, 0.71],
  [0.71, 1],
  [-0.71, 1],
  [-1, 0.71],
];

// Red and green encode independent buses. Blue is bare copper and via plating.
function traceMask(compact) {
  const canvas = document.createElement('canvas');
  canvas.width = compact ? 256 : 512;
  canvas.height = canvas.width * 2;
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / 512, canvas.width / 512);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 512, 1024);
  ctx.lineJoin = 'round';
  function via(x, y) {
    ctx.fillStyle = '#00f';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, tau);
    ctx.fill();
    ctx.fillStyle = '#080808';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, tau);
    ctx.fill();
  }
  function trace(points, color) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineWidth = 4;
    ctx.strokeStyle = color;
    ctx.stroke();
    via(...points[0]);
    via(...points.at(-1));
  }
  for (let i = 0; i < 5; i++) {
    const x = 35 + 17 * i;
    trace(
      [
        [x, 1010],
        [x, 731 + i * 23],
        [x + 83, 648 + i * 23],
        [x + 83, 371 + i * 24],
        [x + 22, 310 + i * 24],
        [x + 22, 33],
      ],
      i % 2 ? '#0f0' : '#f00'
    );
    const u = 270 + 17 * i;
    trace(
      [
        [u, 20],
        [u, 123 + 18 * i],
        [u + 78, 201 + 18 * i],
        [u + 78, 511 - i * 18],
        [u, 589 - i * 18],
        [u, 872 - 14 * i],
        [u + 119, 991 - 14 * i],
      ],
      i % 3 ? '#a00' : '#0f0'
    );
  }
  for (let i = 0; i < 3; i++) {
    trace(
      [
        [458 + i * 18, 19],
        [458 + i * 18, 645 + i * 16],
        [366 + i * 18, 737 + i * 16],
        [366 + i * 18, 851 + i * 16],
      ],
      '#0f0'
    );
    trace(
      [
        [233 - i * 22, 21],
        [233 - i * 22, 228 + i * 10],
        [160 - i * 22, 301 + i * 10],
      ],
      '#800'
    );
    trace(
      [
        [199 + i * 18, 759 + i * 20],
        [141 + i * 18, 817 + i * 20],
        [141 + i * 18, 976],
      ],
      '#700'
    );
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function board(uniforms) {
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 ground;
      void main(){
        ground=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(ground,1.);
      }`,
    fragmentShader: `
      varying vec3 ground;
      uniform sampler2D pcb;
      uniform vec3 cyan, violet;
      uniform float clock, pulse;
      void main(){
        vec2 p=ground.xz;
        vec3 mask=texture2D(pcb,vec2(abs(p.x)/4.55,(p.y+5.7)/10.24)).rgb;
        vec2 tile=abs(fract((p+vec2(0.,.65))/vec2(2.18,2.82))-.5);
        float gap=max(tile.x,tile.y);
        float joint=smoothstep(.486,.486+max(fwidth(gap),.005),gap);
        // Open slots in the substrate reveal real inset light strips below the top surface.
        float slot=(p.y+5.3)/1.61;
        if(abs(abs(p.x)-4.22)<.316 && slot>-.5 && slot<6.5 && abs(fract(slot+.5)-.5)<.434)discard;
        float runner=fract(.145*p.y+.06*abs(p.x)+clock*.26);
        float wave=pow(1.-abs(2.*runner-1.),9.);
        vec3 color=vec3(.013,.021,.055)+vec3(.017,.02,.037)*(1.-gap);
        color+=mask.r*cyan*(.14+wave*.85+pulse*.35);
        color+=mask.g*violet*(.19+.24*wave);
        color+=mask.b*vec3(.58,.31,.075);
        // Gloss on the board follows the virtual image of the front gate.
        vec3 ray=reflect(normalize(ground-cameraPosition),vec3(0,1,0));
        float t=(-6.-p.y)/min(-.001,ray.z);
        vec2 hit=abs(ground.xy+ray.xy*t-vec2(0.,1.5));
        float d=max(max(hit.x,hit.y),dot(hit,vec2(.587)))-3.04;
        float gloss=step(0.,t)*step(ray.z,-.001);
        color+=gloss*(cyan*.22*exp(-abs(d)*2.)+violet*.11*exp(-abs(d+1.2)*2.));
        color=mix(color,vec3(.002,.003,.012),joint);
        color=mix(color,vec3(.023,.009,.08),smoothstep(8.,27.,length(p)));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const surface = new T.Mesh(new T.PlaneGeometry(64, 64), material);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = -0.007;
  return surface;
}

// Give every ring a real Z position. The vertex shader recycles the flattened
// sequence along the tunnel, so the effect survives a change of viewpoint.
function aperture(uniforms, compact) {
  const vertices = [];
  const count = compact ? 12 : 22;
  for (let ring = 0; ring < count; ring++) {
    for (let j = 0; j < 8; j++) {
      const [x, y] = outline[j],
        [u, v] = outline[(j + 1) % 8];
      const width = ring % 3 === 0 ? 0.032 : 0.012;
      const k = 1 - width,
        z = ring / count;
      vertices.push(x, y, z, x * k, y * k, z, u, v, z, u, v, z, x * k, y * k, z, u * k, v * k, z);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, -17), 14);
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
      uniform float clock,pulse;
      varying float depth;
      void main(){
        depth=fract(position.z-clock*.034);
        float angle=depth*(1.27+sin(clock*.37)*.47+pulse*.92);
        float c=cos(angle),s=sin(angle);
        vec2 uv=mat2(c,s,-s,c)*position.xy;
        vec3 p=vec3(uv*(2.86-depth*.76)+vec2(0.,1.5),-6.2-22.*depth);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying float depth;
      uniform vec3 cyan,violet;
      uniform float pulse;
      void main(){
        float fade=smoothstep(0.,.035,depth)*(1.-smoothstep(.64,1.,depth));
        vec3 glow=mix(cyan,violet,smoothstep(.04,.50,depth));
        gl_FragColor=vec4(glow*fade*(1.56+pulse),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new T.Mesh(geometry, material);
}

function background() {
  const sky = new T.SphereGeometry(59, 32, 24);
  const colors = [];
  const pos = sky.attributes.position;
  const horizon = new T.Color(0x7e42ce),
    upper = new T.Color(0x07051b);
  for (let i = 0; i < pos.count; i++) {
    const color = horizon.clone().lerp(upper, 1 - Math.exp(-Math.abs(pos.getY(i)) * 0.18));
    colors.push(...color.toArray());
  }
  sky.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return new T.Mesh(
    sky,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, depthWrite: false })
  );
}

export function createCyberspace({ compact }) {
  const root = new T.Group();
  root.name = 'Inside the terminal';
  const uniforms = {
    pcb: { value: traceMask(compact) },
    cyan: { value: new T.Color(0x3afff4) },
    violet: { value: new T.Color(0xac61ff) },
    pulse: { value: 0 },
    clock: { value: 0 },
  };
  root.add(background(), board(uniforms), aperture(uniforms, compact));

  let seed = 178;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const finish = (color, metalness, roughness) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const black = finish(0x131328, 0.56, 0.39),
    metal = finish(0x55526f, 0.82, 0.32);
  const contacts = finish(0xe7a950, 0.68, 0.32),
    substrate = finish(0x132747, 0.31, 0.59);
  const neon = new T.MeshBasicMaterial(),
    purple = new T.MeshBasicMaterial();
  const ceramic = finish(0x323558, 0.64, 0.52);
  const box = new T.BoxGeometry();
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, compact ? 12 : 20);
  const instances = new Map();
  const model = new T.Object3D();
  function put(material, x, y, z, w, h, d, angle = 0, shape = box) {
    if (!instances.has(shape)) instances.set(shape, new Map());
    const batches = instances.get(shape);
    if (!batches.has(material)) batches.set(material, []);
    model.position.set(x, y, z);
    model.scale.set(w, h, d);
    model.rotation.z = angle;
    model.updateMatrix();
    batches.get(material).push(model.matrix.clone());
  }

  function tower(x, z, w, h, front) {
    const side = Math.sign(x);
    put(black, x, h / 2, z, w, h, w);
    put(substrate, x, 0.12, z, w + 0.38, 0.24, w + 0.38);
    put(metal, x, h + 0.058, z, w + 0.06, 0.116, w + 0.06);
    put(side < 0 ? neon : purple, x, h - 0.084, z, w + 0.015, 0.058, w + 0.015);
    put(black, x, h + 0.13, z, w * 0.76, 0.094, w * 0.76);
    if (!front) return;
    const lit = random() > 0.5 ? neon : purple;
    for (let i = 0; i < 7; i++) {
      const delta = (i - 3) * w * 0.132;
      put(contacts, x + delta, 0.26, z + w / 2 + 0.105, w * 0.07, 0.095, 0.284);
      put(contacts, x - side * (w / 2 + 0.105), 0.26, z + delta, 0.284, 0.095, w * 0.07);
      put(metal, x + delta, 0.49, z + w / 2 + 0.025, w * 0.072, 0.43, 0.105);
      put(metal, x - side * (w / 2 + 0.025), 0.49, z + delta, 0.105, 0.43, w * 0.072);
    }
    const levels = Math.max(1, Math.floor((h - 0.8) / 0.79));
    for (let i = 0; i < levels; i++) {
      const y = 0.93 + i * 0.79;
      put(metal, x, y, z, w + 0.044, 0.091, w + 0.044);
      put(lit, x - side * 0.24 * w, y + 0.171, z + w * 0.5 + 0.008, w * 0.35, 0.047, 0.035);
      put(lit, x - side * (w * 0.5 + 0.008), y + 0.171, z - w * 0.27, 0.035, 0.047, w * 0.34);
    }
    for (const offset of [-0.48, 0.48]) {
      put(neon, x + offset * w, h * 0.55, z + w * 0.5 + 0.02, 0.022, h * 0.82, 0.022);
      put(neon, x - side * (w * 0.5 + 0.02), h * 0.55, z + offset * w, 0.022, h * 0.82, 0.022);
    }
  }

  function capacitor(x, z, size, height) {
    put(black, x, 0.095, z, size + 0.18, 0.19, size + 0.18);
    put(ceramic, x, height * 0.5 + 0.12, z, size, height, size, 0, drum);
    put(metal, x, height + 0.13, z, size * 0.89, 0.069, size * 0.89, 0, drum);
    put(purple, x, height - 0.08, z, size * 1.018, 0.053, size * 1.018, 0, drum);
    put(black, x, height + 0.171, z, size * 0.53, 0.018, 0.031);
    put(black, x, height + 0.171, z, 0.031, 0.018, size * 0.53);
  }

  for (const side of [-1, 1]) {
    // Low rails and recessed light wells frame the unobstructed player area.
    for (let i = 0; i < 7; i++) {
      const z = -5.3 + i * 1.61;
      put(black, side * 4.22, -0.311, z, 0.795, 0.13, 1.565);
      put(substrate, side * 4.22, -0.233, z, 0.634, 0.033, 1.43);
      put(neon, side * 4.22, -0.194, z, 0.088, 0.04, 1.19);
      for (const end of [-1, 1]) put(black, side * 4.22, -0.13, z + 0.717 * end, 0.69, 0.253, 0.04);
      for (const offset of [-0.34, 0.34])
        put(metal, side * (4.22 + offset), -0.087, z, 0.058, 0.39, 1.544);
    }
    tower(side * 5.09, -5.78, 1.82, side < 0 ? 4.4 : 3.51, true);
    tower(side * 7.24, -3.18, 2.13, side < 0 ? 2.9 : 5.8, true);
    tower(side * 7.13, 1.45, 1.72, 3.14, true);
    tower(side * 5.81, 6.45, 2.33, 4.15, true);
    for (let i = 0; i < 4; i++) {
      capacitor(side * 5.22, -3.93 + i * 1.15, 0.61 + random() * 0.2, 1.06 + random() * 0.93);
      capacitor(side * 6.01, 2.75 + i * 0.836, 0.54, 1.1);
    }
    for (let i = 0; i < (compact ? 10 : 17); i++) {
      const angle = (Math.PI * (i + 0.5)) / (compact ? 10 : 17);
      const r = 9 + random() * 6;
      const x = side * (4 + Math.sin(angle) * r);
      tower(x, Math.cos(angle) * r, 1.6 + random(), 2.8 + random() * 8.15, false);
    }
    for (let i = 0; i < 4; i++)
      tower(side * (4.43 + i * 0.48), -10 - i * 4, 2.08, 6 + random() * 6, true);
  }
  // Clipped corners, copper retainers and two light rails form the physical socket.
  for (let i = 0; i < outline.length; i++) {
    const [x, y] = outline[i],
      [u, v] = outline[(i + 1) % 8];
    const angle = Math.atan2(v - y, u - x),
      length = Math.hypot(v - y, u - x);
    function bar(material, r, width, z, depth) {
      put(
        material,
        ((x + u) * r) / 2,
        1.5 + ((y + v) * r) / 2,
        z,
        length * r + 0.046,
        width,
        depth,
        angle
      );
    }
    bar(black, 3.24, 0.53, -6, 0.77);
    bar(metal, 3.39, 0.12, -5.6, 0.059);
    bar(neon, 3.02, 0.075, -5.57, 0.092);
    bar(purple, 3.5, 0.044, -5.62, 0.09);
    for (let j = 1; j < length * 12; j++) {
      const k = j / (length * 12);
      put(
        j % 4 === 0 ? neon : contacts,
        (x + (u - x) * k) * 3.23,
        1.5 + (y + (v - y) * k) * 3.23,
        -5.592,
        0.059,
        0.193,
        0.078,
        angle
      );
    }
    put(purple, x * 2.9, 1.5 + y * 2.9, -16, 0.025, 0.025, 20);
  }
  put(black, 0, 1.5, -28, 8.2, 8.2, 0.3);

  for (const [geometry, batches] of instances) {
    for (const [material, matrices] of batches) {
      const mesh = new T.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      root.add(mesh);
    }
  }
  instances.clear();

  const pins = new T.InstancedMesh(box, neon, compact ? 55 : 130);
  const packets = Array.from({ length: pins.count }, () => ({
    phase: random(),
    angle: random() * tau,
    radius: 1.67 + random() * 1.21,
    size: 0.015 + random() * 0.03,
  }));
  pins.frustumCulled = false;
  pins.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(pins);

  const cyan = new T.Color(0x34ecff),
    violet = new T.Color(0x9a50ff);
  const accent = new T.Color();
  function setRole(role) {
    uniforms.cyan.value.copy(cyan).lerp(accent.set(role.secondary), 0.15);
    uniforms.violet.value.copy(violet).lerp(accent.set(role.primary), 0.23);
    neon.color.copy(uniforms.cyan.value).multiplyScalar(2.75);
    purple.color.copy(uniforms.violet.value).multiplyScalar(1.94);
  }
  function update(seconds, pulse) {
    uniforms.clock.value = seconds;
    uniforms.pulse.value = pulse;
    for (let i = 0; i < packets.length; i++) {
      const { phase, angle, radius, size } = packets[i];
      const t = (phase + seconds * 0.11) % 1;
      const a = angle + 0.3 * t;
      model.position.set(Math.cos(a) * radius, 1.5 + Math.sin(a) * radius, -18 + 13 * t);
      model.scale.set(size, size, (0.31 + 0.55 * pulse) * Math.sin(Math.PI * t));
      model.rotation.z = a;
      model.updateMatrix();
      pins.setMatrixAt(i, model.matrix);
    }
    pins.instanceMatrix.needsUpdate = true;
  }
  return {
    root,
    setRole,
    update,
    dispose() {
      const geometries = new Set(),
        materials = new Set();
      root.traverse((o) => {
        if (!o.isMesh) return;
        geometries.add(o.geometry);
        materials.add(o.material);
        if (o.isInstancedMesh) o.dispose();
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      uniforms.pcb.value.dispose();
    },
  };
}
