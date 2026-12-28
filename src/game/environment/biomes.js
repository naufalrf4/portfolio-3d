import * as T from 'three';

// Echo and Prism use a single landscape draw in place of the entire urban
// skyline. RGB contains baked illustration ink. The fourth channel selects a
// surface treatment for atmospheric depth, water or a luminous detail.
const stone = 0,
  foliage = 1,
  luminous = 2,
  cascade = 3,
  sea = 4,
  vapour = 5;
const tau = 2 * Math.PI;

export function landscapeMaterial(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec4 paint;
      varying vec4 surface;
      varying vec3 world;
      void main() {
        surface = paint;
        world = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 world;
      varying vec4 surface;
      uniform sampler2D grain;
      uniform int universe;
      uniform float seconds;
      uniform vec3 sun;
      float field(vec2 p) { return texture2D(grain,p).r; }
      void main() {
        bool forest = universe == 4;
        vec3 eye = normalize(world-cameraPosition);
        float depth = length(world-cameraPosition);
        float light = max(0.,dot(eye,sun));
        float kind = surface.w;
        vec3 color = surface.rgb;
        float mist = 1. - smoothstep(-5.8,5.,world.y);
        vec3 haze = forest ? vec3(.022,.17,.263) : vec3(.62,.219,.296);
        if (kind > 3.5 && kind < 4.5) {
          vec2 p = world.xz;
          if(forest) {
            float wave = field(p*vec2(.011,.059)+vec2(0.,.004*seconds));
            wave += .39*field(p*vec2(.027,.164)-.003*seconds);
            wave=mix(wave,.63,smoothstep(.05,.77,length(fwidth(p))));
            float angle = dot(eye.xz/max(.001,length(eye.xz)),normalize(sun.xz));
            float streak = pow(max(0.,angle),92.);
            float sky = smoothstep(.1,.94,1.-abs(eye.y));
            vec3 reflection = mix(vec3(.002,.01,.035),vec3(.008,.089,.155),sky);
            reflection += vec3(.18,.91,.59) * streak * smoothstep(.47,.91,wave);
            reflection += vec3(.04,.23,.19)*smoothstep(.84,.94,wave)*sky;
            color = reflection*(.56+.56*wave);
          } else {
            float bank = field(p*.0023)*.66 + field(p*.0061)*.24 + field(p*.016)*.1;
            color = mix(vec3(.138,.045,.23),vec3(1.22,.4,.36),smoothstep(.21,.75,bank));
            color += vec3(.41,.31,.12)*smoothstep(.55,.61,bank);
          }
        } else if (kind > 2.5 && kind < 3.5) {
          // Long vertical highlights flowing down the waterfall ribbons.
          float foam = field(vec2(dot(world.xz,vec2(.21,.17)),world.y*.009+seconds*.071));
          color *= .59 + .87*smoothstep(.19,.81,foam);
          color += .56*smoothstep(.68,.73,foam);
        } else if(kind < 1.5) {
          float wash = field(vec2((world.x+world.z*.57)*.003,world.y*.012));
          color *= .82 + .39*wash;
          if(forest) {
            float band = 1.-smoothstep(0.,3.4,abs(world.y+2.9+wash*2.5));
            color += vec3(.009,.074,.118)*band*mix(.32,1.,wash);
          }
        }
        float fog = smoothstep(12.,116.,depth) * .83;
        if (kind < 2.5 || kind > 4.5) fog += mist * smoothstep(8.,53.,depth)*(forest?.32:.13);
        if (kind > 1.5 && kind < 2.5) fog *= .35;
        if (kind > 2.5 && kind < 3.5) fog *= .32;
        haze += (forest?vec3(.015,.066,.09):vec3(.33,.19,.082))*pow(light,11.);
        color = mix(color,haze,min(.91,fog));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function landscape() {
  const points = [],
    paints = [];
  function tri(a, b, c, color, kind = stone) {
    points.push(...a, ...b, ...c);
    paints.push(...color, kind, ...color, kind, ...color, kind);
  }
  function quad(a, b, c, d, color, kind) {
    tri(a, b, c, color, kind);
    tri(a, c, d, color, kind);
  }
  function finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute('paint', new T.Float32BufferAttribute(paints, 4));
    return geometry;
  }
  return { tri, quad, finish };
}

const tint = (color, factor) => color.map((v) => v * factor);
const lerp = (a, b, t) => a.map((v, i) => v + t * (b[i] - v));
const polar = (angle, rx, rz, y) => [Math.sin(angle) * rx, y, -15 - Math.cos(angle) * rz];

// The open valley to the north frames the crescent from the studio.
function valley(a) {
  return Math.min(1, Math.abs(Math.sin((a + 0.137) * 0.5)) * 4.8);
}

function ridge({ tri, quad }, random, layer, compact) {
  const count = compact ? 84 : 132;
  const rx = [69, 48, 32][layer],
    rz = [91, 69, 53][layer];
  const faces = [
    [0.024, 0.09, 0.218],
    [0.012, 0.075, 0.124],
    [0.004, 0.035, 0.054],
  ];
  const sections = [];
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count;
    const mass =
      0.62 + 0.21 * Math.cos(7 * a + layer * 2.7) + 0.14 * Math.sin(13 * a) + random() * 0.22;
    const h = [33, 17, 5][layer] * mass * valley(a) - [1, 2, 4][layer];
    const point = polar(a, rx * (0.94 + random() * 0.09), rz * (0.96 + random() * 0.08), h);
    const base = polar(a, rx * 0.87, rz * 0.9, -9);
    const middle = lerp(base, point, 0.25 + random() * 0.35);
    middle[0] += random() * 3 - 1.5;
    sections.push({ point, base, middle, cap: lerp(point, middle, 0.13 + random() * 0.29) });
  }
  for (let i = 0; i < count; i++) {
    const a = sections[i],
      b = sections[(i + 1) % count];
    const side = b.point[1] > a.point[1];
    const color = faces[layer];
    const scale = side ? 1.39 : 0.58;
    tri(a.base, b.base, a.middle, color);
    tri(b.base, a.middle, b.middle, tint(color, 0.75));
    tri(a.middle, b.middle, a.cap, tint(color, scale * 0.75));
    tri(a.cap, b.middle, b.cap, tint(color, scale));
    const ice = layer === 0 && a.point[1] > 6;
    quad(
      a.cap,
      b.cap,
      b.point,
      a.point,
      ice ? tint([0.1, 0.45, 0.54], scale) : tint(color, scale * 1.23)
    );
  }
}

function pine({ tri, quad }, random, x, y, z, h, detailed) {
  const turn = random() * tau;
  const radius = h * (0.126 + 0.077 * random());
  const levels = detailed ? 6 : 4;
  const wood = [0.003, 0.011, 0.019];
  const base = [0.002, 0.039 + random() * 0.036, 0.053 + random() * 0.025];
  const glow = [0.07, 0.92, 0.56];
  for (let side = 0; side < (detailed ? 2 : 1); side++) {
    const a = detailed ? turn + (side * Math.PI) / 2 : Math.atan2(-x, -z - 15);
    const point = (u, v) => [x + u * Math.cos(a), y + h * v, z - u * Math.sin(a)];
    quad(
      point(-h * 0.014, 0),
      point(h * 0.014, 0),
      point(h * 0.005, 0.79),
      point(-h * 0.005, 0.79),
      wood,
      foliage
    );
    for (let j = 0; j < levels; j++) {
      const u = j / levels;
      const width = radius * (1 - u * 0.79);
      const lift = 0.13 + u * 0.79;
      const peak = point(0, Math.min(1, lift + 0.31));
      for (const sign of [-1, 1]) {
        const extent = width * sign * (0.83 + 0.29 * random());
        const branch = point(extent, lift + random() * 0.021);
        const lower = point(0, lift + 0.096);
        const color = tint(base, (0.47 + u * 0.59) * (sign > 0 ? 1.37 : 0.72));
        tri(peak, branch, lower, color, foliage);
        if (!detailed) continue;
        const tip = point(extent * 0.74, lift - 0.024);
        tri(lerp(peak, branch, 0.83), tip, lower, tint(color, 0.68), foliage);
        if (sign === 1 && j % 2 === 0)
          tri(
            lerp(peak, branch, 0.61),
            branch,
            lerp(branch, lower, 0.088),
            tint(glow, 0.23 + 0.28 * random()),
            luminous
          );
      }
    }
  }
}

function forest(batch, random, compact) {
  for (let layer = 0; layer < 3; layer++) ridge(batch, random, layer, compact);
  const count = compact ? 164 : 294;
  for (let i = 0; i < count; i++) {
    const a = (tau * (i + random())) / count;
    const near = i % 3 === 0;
    const xz = near ? 0.87 + random() * 0.11 : 1.02 + random() * 0.29;
    const [x, y, z] = polar(a, 34 * xz, 55 * xz, -6.75);
    const height = (near ? 10.8 : 9.4) * (0.61 + random() * 0.73) * (0.59 + 0.69 * valley(a));
    pine(batch, random, x, y, z, height, near && (!compact || i % 2 === 0));
  }
  // Sentinel pines and lights along the lakeshore. Keep the central airspace clear.
  for (const [x, z, h] of [
    [-26, -13, 27],
    [-25, -38, 19],
    [26, -27, 24],
    [27, 4, 20],
    [-26, 8, 17],
    [11, -59, 17],
    [-26, -55, 21],
    [22, -64, 23],
    [-13, 28, 18],
    [16, 29, 26],
  ]) {
    pine(batch, random, x, -6.74, z, h, true);
  }
  for (let i = 0; i < (compact ? 125 : 310); i++) {
    const a = tau * random(),
      r = 0.86 + random() * 0.29;
    const [x, y, z] = polar(a, 32 * r, 51 * r, -5.9 + random() * 11.8);
    const size = 0.043 + random() * 0.093;
    const color = random() < 0.32 ? [1.12, 2.6, 0.25] : [0.06, 1.42, 1.57];
    batch.quad(
      [x - size, y, z],
      [x, y + size * 1.24, z],
      [x + size, y, z],
      [x, y - size, z],
      color,
      luminous
    );
  }
}

function cloud(batch, random, x, y, z, w) {
  const base = [0.65, 0.247, 0.414],
    peach = [1.63, 0.68, 0.51],
    highlight = [1.74, 1.15, 0.75];
  const angle = Math.atan2(-x, -z - 15);
  const point = (u, v) => [x + w * u * Math.cos(angle), y + w * v, z - w * u * Math.sin(angle)];
  const n = 24;
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const peak = Math.sin(Math.PI * u);
    const v =
      peak * (0.151 + 0.024 * Math.sin(22 * u) + 0.035 * Math.cos(13 * u) + random() * 0.021);
    const lo = -peak * 0.069;
    rows.push([
      point(u - 0.5, lo),
      point(u - 0.5, v * 0.41),
      point(u - 0.5, v * 0.93),
      point(u - 0.5, v),
    ]);
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 3; j++) {
      const a = rows[i],
        b = rows[i + 1];
      batch.quad(a[j], b[j], b[j + 1], a[j + 1], [base, peach, highlight][j], vapour);
    }
}

function isle(batch, random, [x, y, z, r, h], compact, falls) {
  const { tri, quad } = batch;
  const segments = compact ? 10 : 15;
  const center = [x, y + 0.16, z];
  const coast = [];
  for (let i = 0; i < segments; i++) {
    const a = (tau * i) / segments;
    const size = r * (0.8 + 0.27 * random());
    const point = (v, scale) => [
      x + Math.sin(a) * size * scale,
      y + v,
      z + Math.cos(a) * size * 0.77 * scale,
    ];
    const lip = point((random() - 0.5) * 0.27, 1);
    const cap = point(-0.36, 1.04);
    const shelf = point(-h * (0.19 + random() * 0.17), 0.91);
    const shard = point(-h * (0.42 + random() * 0.23), 0.41 + random() * 0.33);
    const tip = point(-h * (0.7 + random() * 0.41), 0.19);
    tip[0] += r * 0.37 * Math.sin(z);
    coast.push({ lip, cap, shelf, shard, tip });
  }
  for (let i = 0; i < segments; i++) {
    const a = coast[i],
      b = coast[(i + 1) % segments];
    const side = (tau * (i + 0.5)) / segments;
    const sunlit = Math.max(0, -0.81 * Math.sin(side) - 0.42 * Math.cos(side));
    const shade = 0.29 + 0.46 * random() + sunlit;
    tri(center, a.lip, b.lip, tint([1.12, 0.344, 0.14], 0.68 + random() * 0.65));
    quad(a.lip, b.lip, b.cap, a.cap, tint([2, 0.82, 0.25], shade), luminous);
    quad(
      a.cap,
      b.cap,
      b.shelf,
      a.shelf,
      tint([0.136 + 0.33 * sunlit, 0.037 + 0.092 * sunlit, 0.136], shade)
    );
    tri(
      a.shelf,
      b.shelf,
      b.shard,
      tint([0.35 + 0.37 * sunlit, 0.052 + 0.09 * sunlit, 0.152], shade)
    );
    tri(a.shelf, b.shard, a.shard, tint([0.086, 0.021, 0.12], shade));
    tri(a.shard, b.shard, a.tip, tint([0.044, 0.013, 0.097], shade));
    tri(a.tip, b.shard, b.tip, tint([0.104, 0.025, 0.16], shade));
    if (i % 3 === 0) tri(a.cap, lerp(a.cap, b.cap, 0.18), a.shard, [0.81, 0.15, 0.18], luminous);
  }

  // Clusters of flat-topped trees grow only on the sunlit shelf.
  for (let k = 0; k < (compact ? 3 : 6); k++) {
    const offset = (random() - 0.5) * r * 1.08;
    const tx = x + offset,
      tz = z + random() * r * 0.24;
    const size = r * (0.19 + random() * 0.16);
    tri(
      [tx - 0.067, y, tz],
      [tx + 0.067, y, tz],
      [tx + 0.14, y + size, tz],
      [0.072, 0.023, 0.094],
      foliage
    );
    for (let j = 0; j < 3; j++) {
      const top = [
        tx + 0.13 + size * (j - 1) * 0.28,
        y + size * (0.93 + 0.25 * (j % 2)),
        tz + 0.23 * j,
      ];
      const p = (u, v) => [top[0] + u * size, top[1] + v * size, top[2]];
      quad(
        p(-0.42, -0.15),
        p(0.48, -0.13),
        p(0.28, 0.12),
        p(-0.24, 0.16),
        [0.42, 0.024, 0.116],
        foliage
      );
      tri(p(-0.4, 0.02), p(0.35, 0.1), p(-0.02, 0.26), [1.59, 0.209, 0.25], foliage);
    }
  }
  if (!falls) return;
  const axis = Math.atan2(-x, -z - 15);
  const width = r * 0.33;
  const at = (u, v) => [
    x + Math.sin(axis) * r * 1.09 + u * width * Math.cos(axis),
    y + v,
    z + Math.cos(axis) * r * 0.86 - u * width * Math.sin(axis),
  ];
  for (let i = 0; i < 7; i++) {
    const left = i / 7 - 0.5,
      right = left + 0.139;
    const foot = -(y + 8.5) + random() * 0.64;
    const light = i % 2 ? [0.098, 0.55, 0.89] : [0.53, 1.39, 1.94];
    const start = at(left, 0),
      end = at(right, 0);
    quad(lerp(center, start, 0.52), lerp(center, end, 0.52), end, start, light, cascade);
    quad(start, end, at(right * 0.96, -0.73), at(left * 0.96, -0.73), light, cascade);
    quad(
      at(left * 0.96, -0.73),
      at(right * 0.96, -0.73),
      at(right * 0.72, foot),
      at(left * 0.72, foot),
      light,
      cascade
    );
  }
}

function archipelago(batch, random, compact) {
  const bankCount = compact ? 11 : 19;
  for (let i = 0; i < bankCount; i++) {
    const a = (tau * (i + 0.29 * random())) / bankCount;
    cloud(batch, random, ...polar(a, 57, 71, -4 + random() * 8), 20 + random() * 27);
  }
  for (const site of [
    [-28, 4, -28, 5.4, 12],
    [29, 7, -12, 6.1, 13],
    [-31, 10, 5, 5.4, 12],
    [22, 6, -58, 7.4, 15],
    [-8, 4, -62, 5.5, 12],
    [-34, 8, -55, 9.5, 18],
    [7, 8, 33, 7.8, 14],
    [-19, 4, 32, 5.8, 9],
    [32, 12, -39, 4.9, 13],
    [-45, 16, -24, 6.4, 14],
  ])
    isle(batch, random, site, compact, true);
  for (let i = 0; i < (compact ? 12 : 23); i++) {
    const a = (tau * (i + random())) / (compact ? 12 : 23);
    const [x, y, z] = polar(a, 47, 74, 1.2 + random() * 15);
    isle(batch, random, [x, y, z, 1.5 + random() * 3, 4 + random() * 7], true, false);
  }
}

export function buildLandscape(index, compact, random) {
  const batch = landscape();
  const lake = index === 4;
  const y = lake ? -6.5 : -8.5;
  batch.quad([-144, y, 144], [144, y, 144], [144, y, -144], [-144, y, -144], [0, 0, 0], sea);
  if (lake) forest(batch, random, compact);
  else archipelago(batch, random, compact);
  return batch.finish();
}
