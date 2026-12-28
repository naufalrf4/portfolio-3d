import { asset } from '../../shared/assets.js';
import * as T from 'three';
import { createInkBatch, createInkMaterial, ink, neon, beacon, randomSequence } from './city.js';
import { addDockLights, addLandmarks } from './city-landmarks.js';
import { nearStops, stops } from '../controls/movement.js';

// The controller and the roof geometry consume these same twelve isolated
// rectangles. All landings share y = 0. Portals transfer the visitor between them.
export const platforms = [
  [-6, 6, -16, -9], // About
  [-14, 0, -29, -20], // Play
  [6, 18, -31, -20], // Work
  [1, 16, -46, -35], // Contact
  [-16, -3, -46, -35], // Guestbook
  [-16, -7, -16, -9], // Services
  [10, 19, -16, -9], // Publications
  ...nearStops.map(({ x, z }) => [x - 5, x + 5, z - 4, z + 4]),
];

const steel = [0.4, 0.017, 0.01, 0.024];
const concrete = [0.2, 0.01, 0.005, 0.17];
const paper = [0, 0, 0, 0.48];
const streetY = -13;
const roads = [-47.85, -33, -17.9, -6.9, 5.7];
const suspended = new Set(['/playground', '/guestbook', '/chat', '/contact/meeting', '/links']);

function paintLine(batch, a, b, width, color, y = 0.008) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = ((a[1] - b[1]) * width) / (2 * len);
  const dz = ((b[0] - a[0]) * width) / (2 * len);
  batch.quad(
    [a[0] + dx, y, a[1] + dz],
    [b[0] + dx, y, b[1] + dz],
    [b[0] - dx, y, b[1] - dz],
    [a[0] - dx, y, a[1] - dz],
    color
  );
}

// Different floor prints distinguish the islands from above. Keep the centres
// clear for the landing markers in effects.js.
function floorPrints(batch, nature = false) {
  const copper = nature ? [0.17, 0.17, 0.042, 0.021] : [0.15, 0.55, 0, 0.02];
  const chalk = nature ? [0.19, 0.015, 0.072, 0.027] : [0.16, 0.025, 0.11, 0.13];
  function path(points, width, color) {
    for (let i = 1; i < points.length; i++)
      paintLine(batch, points[i - 1], points[i], width, color);
  }
  function arc(x, z, r, from, to, width, color) {
    const count = Math.max(6, Math.ceil((to - from) * 8));
    const points = Array.from({ length: count + 1 }, (_, i) => {
      const angle = from + ((to - from) * i) / count;
      return [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
    });
    path(points, width, color);
  }

  // Work — copper traces on a board.
  const workshop = stops.find((stop) => stop.path === '/projects');
  const trace = (x, z) => [workshop.x + x, workshop.z + z];
  for (let i = 0; i < 4; i++) {
    const dx = i * 0.23;
    const via = trace(-0.09 - dx, 1.21 + dx);
    path(
      [trace(-7.7, -0.7 + dx), trace(-4.6 - dx, -0.7 + dx), trace(-2.7 - dx, 1.2 + dx), via],
      0.052,
      i === 0 ? copper : chalk
    );
    arc(...via, 0.103, 0, Math.PI * 2, 0.045, ink);
    path(
      [trace(0.85 + dx, -0.07), trace(0.85 + dx, -0.64 - dx), trace(2.3 + dx, -2.09 - dx)],
      0.049,
      chalk
    );
  }
  for (let i = 0; i < 8; i++) {
    paintLine(
      batch,
      trace(-5.72, -2.47 + i * 0.24),
      trace(-5.2, -2.47 + i * 0.24),
      0.096,
      i % 2 ? chalk : paper
    );
  }

  // Play — a painted half-court.
  arc(-9, -25, 2.41, -Math.PI / 2, Math.PI / 2, 0.075, chalk);
  arc(-9, -25, 2.85, Math.PI / 2, Math.PI * 1.5, 0.32, copper);
  path(
    [
      [-9, -28.66],
      [-9, -26.1],
    ],
    0.096,
    chalk
  );
  path(
    [
      [-9, -23.9],
      [-9, -20.32],
    ],
    0.096,
    chalk
  );
  // About — corner crop marks on a contact sheet.
  const portrait = stops.find((stop) => stop.path === '/about');
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const corner = [portrait.x + sx * 2.08, portrait.z + sz * 2.4];
      path(
        [[corner[0] - sx * 0.76, corner[1]], corner, [corner[0], corner[1] - sz * 0.76]],
        0.115,
        chalk
      );
    }
  // Contact — two broadcast lobes.
  for (let i = 0; i < 4; i++)
    for (const a of [0, Math.PI]) {
      arc(
        8.5,
        -42,
        1.3 + i * 0.58,
        a - 0.68,
        a + 0.68,
        i === 3 ? 0.22 : 0.075,
        i === 3 ? copper : chalk
      );
    }

  // Guestbook — a large stamped speech bubble.
  path(
    [
      [-12.6, -44.1],
      [-6.3, -44.1],
      [-6.3, -39.9],
      [-9.9, -39.9],
      [-11.1, -38.8],
      [-11.1, -39.9],
      [-12.6, -39.9],
      [-12.6, -44.1],
    ],
    0.09,
    chalk
  );
  for (const x of [-10.43, -9.5, -8.57]) arc(x, -40.46, 0.12, 0, Math.PI * 2, 0.085, copper);

  // Services — concentric wrench cut-outs. Publications — scored page edges.
  for (let i = 0; i < 3; i++) {
    arc(
      -11.5,
      -12,
      1.93 + i * 0.29,
      0.86,
      Math.PI * 2 - 0.86,
      i ? 0.079 : 0.16,
      i ? chalk : copper
    );
    const x = 11.45 + i * 0.35,
      z = -14.31 + i * 0.32;
    path(
      [
        [x + 0.79, z],
        [x, z],
        [x, z + 3.4],
        [x + 4.97, z + 3.4],
        [x + 4.97, z + 2.61],
      ],
      0.063,
      i === 2 ? copper : chalk
    );
  }
  for (const { x, z, path: route } of nearStops) {
    const mark = (points, width, color) =>
      path(
        points.map(([u, v]) => [x + u, z + v]),
        width,
        color
      );
    if (route === '/chat') {
      // Interrupted boarding lines and sequential chevrons lead to the screen.
      for (const side of [-1, 1]) {
        const rail = side * 3.65;
        mark(
          [
            [rail, 2.85],
            [rail, -2.85],
          ],
          0.13,
          copper
        );
        for (let i = -2; i <= 2; i++)
          mark(
            [
              [rail - side * 0.59, i + 0.2],
              [rail - side * 0.88, i - 0.09],
              [rail - side * 1.17, i + 0.2],
            ],
            0.068,
            chalk
          );
      }
    } else if (route === '/cv') {
      mark(
        [
          [-2.76, -2.72],
          [1.59, -2.72],
          [2.76, -1.55],
          [2.76, 2.72],
          [-2.76, 2.72],
          [-2.76, -2.72],
        ],
        0.093,
        chalk
      );
      mark(
        [
          [1.59, -2.72],
          [1.59, -1.55],
          [2.76, -1.55],
        ],
        0.076,
        copper
      );
      for (let i = 0; i < 3; i++)
        mark(
          [
            [-2, 1.45 + i * 0.36],
            [1.31 - i * 0.74, 1.45 + i * 0.36],
          ],
          0.085,
          chalk
        );
    } else if (route === '/contact/meeting') {
      for (let j = 0; j < 24; j++) {
        const a = (j * Math.PI) / 12;
        const point = (r) => [r * Math.cos(a), r * Math.sin(a)];
        mark(
          [point(2.73), point(j % 3 ? 2.53 : 2.19)],
          j % 3 ? 0.044 : 0.113,
          j % 3 ? chalk : copper
        );
      }
      arc(x, z, 2.85, 0, Math.PI * 2, 0.061, chalk);
    } else if (route === '/links') {
      for (const side of [-1, 1]) {
        const a = side < 0 ? Math.PI : 0;
        arc(x + side * 2.04, z, 1.32, a - 2.14, a + 2.14, 0.18, side < 0 ? chalk : copper);
        mark(
          [
            [side * 1.31, -1.11],
            [side * 0.57, -1.11],
          ],
          0.18,
          side < 0 ? chalk : copper
        );
      }
    } else {
      mark(
        [
          [-3, -2.04],
          [3, -2.04],
          [3, 2.04],
          [-3, 2.04],
          [-3, -2.04],
        ],
        0.081,
        chalk
      );
      for (const s of [-1, 1]) {
        mark(
          [
            [s * 3, -2.04],
            [s * 1.18, -0.55],
          ],
          0.121,
          copper
        );
        mark(
          [
            [s * 3, 2.04],
            [s * 1.63, 0.64],
          ],
          0.073,
          chalk
        );
      }
    }
  }
}

// One periodic albedo/height field keeps the same texel density on every roof.
function deckTextures(compact) {
  const random = randomSequence(19);
  const n = compact ? 128 : 256;
  const albedo = new Uint8Array(n * n * 4);
  const normals = new Uint8Array(n * n * 4);
  const height = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = Math.min(x, n - 1 - x) / n,
        v = Math.min(y, n - 1 - y) / n;
      const seam = Math.min(u, v) < 0.007;
      const d = Math.hypot(u - 0.048, v - 0.048);
      const bolt = d < 0.014;
      const edge = Math.min(u, v) < 0.014;
      const grit = random();
      const stain = (Math.sin(x * 0.11 + y * 0.045) + Math.sin(x * 0.09 + y * 0.061)) * 0.5;
      const c = seam || bolt ? 37 : edge ? 190 : 133 + 50 * grit + stain * 14;
      const i = y * n + x;
      albedo.set([c, c, c, 255], i * 4);
      height[i] = (seam ? -0.55 : bolt ? -0.36 : 0) + grit * 0.07;
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const dx = height[i] - height[y * n + ((x + 1) % n)];
      const dy = height[i] - height[((y + 1) % n) * n + x];
      normals.set([128 + dx * 150, 128 + dy * 150, 250, 255], i * 4);
    }
  function texture(pixels) {
    const t = new T.DataTexture(pixels, n, n);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }
  const map = texture(albedo);
  map.colorSpace = T.SRGBColorSpace;
  return { map, normalMap: texture(normals) };
}

// The CC0 asphalt covers four plates. Stamp the seams in the same positions as
// the procedural fallback so swapping materials never shifts the painted route.
function plateAlbedo(image) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return image;
  ctx.drawImage(image, 0, 0, 512, 512);
  for (const x of [0, 256])
    for (const y of [0, 256]) {
      ctx.strokeStyle = 'rgba(164,180,207,0.34)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, 250, 250);
      ctx.strokeStyle = 'rgba(9,8,16,0.83)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, 256, 256);
      for (const dx of [12, 244])
        for (const dy of [12, 244]) {
          ctx.fillStyle = '#151621';
          ctx.beginPath();
          ctx.arc(x + dx, y + dy, 3.5, 0, 2 * Math.PI);
          ctx.fill();
        }
    }
  return canvas;
}

function loadAsphalt(material, onChange) {
  const loader = new T.ImageLoader();
  let disposed = false;
  const files = {
    map: 'asphalt.webp',
    normalMap: 'asphalt-normal.webp',
    roughnessMap: 'asphalt-rough.webp',
  };
  for (const [key, name] of Object.entries(files)) {
    loader.load(asset(name), (image) => {
      if (disposed) return;
      const map = new T.Texture(key === 'map' ? plateAlbedo(image) : image);
      if (key === 'map') map.colorSpace = T.SRGBColorSpace;
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.repeat.setScalar(0.5);
      map.anisotropy = 4;
      map.needsUpdate = true;
      // Only introducing a map needs a fresh shader. Replacing the initial
      // procedural colour and normal textures keeps the same program.
      if (!material[key]) material.needsUpdate = true;
      else material[key].dispose();
      material[key] = map;
      onChange();
    });
  }
  return () => {
    disposed = true;
  };
}

// Interpolating four edge distances avoids a separate light per strip. The same
// physical material and its normal map still handle sky and character lighting.
function surfaceGrain() {
  const random = randomSequence(10321);
  const data = Uint8Array.from({ length: 128 * 128 }, () => random() * 256);
  const grain = new T.DataTexture(data, 128, 128, T.RedFormat);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

function wetDeck(shader, palette, grain) {
  shader.uniforms.railInk = palette.primary;
  shader.uniforms.laneInk = palette.secondary;
  shader.uniforms.pilotIndex = palette.universe;
  shader.uniforms.grainMap = { value: grain };
  shader.vertexShader =
    `
    attribute vec4 deckEdges;
    attribute vec2 emitter;
    varying vec4 edges;
    varying vec2 pavement, fromEmitter;
  ` +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      edges = deckEdges;
      fromEmitter = position.xz - emitter;
      pavement = position.xz;`
    );
  shader.fragmentShader =
    `
    uniform vec3 railInk, laneInk;
    uniform int pilotIndex;
    uniform sampler2D grainMap;
    varying vec4 edges;
    varying vec2 pavement, fromEmitter;
    float fineLine(float coordinate, float width) {
      float aa=max(fwidth(coordinate),.001);
      float stripe=abs(fract(coordinate)-.5);
      return (1.-smoothstep(width-aa,width+aa,stripe))*(1.-smoothstep(.2,.55,aa));
    }
  ` +
    shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      vec2 rim = min(edges.xz,edges.yw);
      float distanceToRim = min(rim.x,rim.y);
      float mount = length(fromEmitter);
      vec2 q = mat2(.8,.6,-.6,.8)*pavement;
      float coarse = texture2D(grainMap,pavement*.00371).r;
      float medium = texture2D(grainMap,q*.0123).r;
      float grain = texture2D(grainMap,pavement*.057).r;
      float wear = .52*coarse+.31*medium+.17*grain;
      float wet = smoothstep(.469,.65,wear);
      float lip = 1.-smoothstep(.02,.92,distanceToRim);
      if(pilotIndex>=4) {
        // Moss-covered stone and ochre sandstone share relief, never the
        // repeating panel outlines or rivets printed on the steel albedo.
        bool forest = pilotIndex==4;
        vec3 rock = forest ? vec3(.014,.041,.067) : vec3(.183,.058,.078);
        vec3 soil = forest ? vec3(.031,.147,.088) : vec3(.393,.203,.086);
        float moss = smoothstep(.48,.68,wear+lip*.34);
        vec3 slope = mix(rock,soil,moss)*(.63+.48*grain+.28*medium);
        float vein = 1.-smoothstep(.003,.021,abs(wear-.446));
        diffuseColor.rgb = slope * (1.-vein*.33);
        roughnessFactor = forest ? .79-.54*wet : .87-.19*wet;
        totalEmissiveRadiance += laneInk*lip*moss*(.025+.047*grain);
        if(forest)totalEmissiveRadiance+=laneInk*.063*vein*grain;
      } else {
        // The same weather mask changes albedo, gloss and worn-on paint.
        roughnessFactor=mix(clamp(roughnessFactor,.48,.88),.34,wet);
        diffuseColor.rgb *= (.72+.42*medium)*(1.-.28*wet);
        float axis = rim.x<rim.y?pavement.y:pavement.x;
        float gutter = 1.-smoothstep(.063,.081,abs(distanceToRim-.39));
        float grille = fineLine(axis*8.5,.21)*gutter;
        diffuseColor.rgb *= 1.-grille*.84;
        if(pilotIndex==1) {
          float pcb = max(fineLine(q.x*2.1,.012),fineLine(q.y*2.1,.012));
          totalEmissiveRadiance += railInk*.054*pcb*medium;
        } else if(pilotIndex==2) {
          float tread = fineLine(q.x*6.8,.083)*fineLine(q.y*3.1,.33);
          float chevron = fineLine((axis+distanceToRim)*3.7,.23)*lip;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.182,.056,.023),.49*wear);
          diffuseColor.rgb += vec3(.16,.072,.013)*chevron*medium;
          roughnessFactor = clamp(roughnessFactor+.26*grille-.11*tread,.19,.96);
        } else if(pilotIndex==3) {
          float line = 1.-smoothstep(.015,.039,abs(distanceToRim-.73));
          totalEmissiveRadiance += laneInk*line*(.12+.13*grain);
        }
        vec3 edgeGlow = railInk * exp(-6.5 * distanceToRim);
        edgeGlow += laneInk * exp(-13.0 * abs(distanceToRim-0.22));
        totalEmissiveRadiance += edgeGlow * .091 * (.63+wet);
      }
      totalEmissiveRadiance += laneInk * (.035+wet*.069) * exp(-mount*1.38);
    `
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
      if (pilotIndex>=4) metalnessFactor=.017;
    `
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
      // Compress the moving key-light reflection without dimming lane markers.
      vec3 glint = reflectedLight.directSpecular;
      reflectedLight.directSpecular /= 1. + 1.65 * max(glint.r,max(glint.g,glint.b));
    `
      )
      .replace(
        '#include <opaque_fragment>',
        `
      outgoingLight *= .45 + .55*smoothstep(.59,1.12,mount);
      #include <opaque_fragment>
    `
      );
}

function outline([l, r, back, front], inset, clip) {
  l += inset;
  r -= inset;
  back += inset;
  front -= inset;
  if (!clip)
    return [
      [l, front],
      [r, front],
      [r, back],
      [l, back],
    ];
  return [
    [l + clip, front],
    [r - clip, front],
    [r, front - clip],
    [r, back + clip],
    [r - clip, back],
    [l + clip, back],
    [l, back + clip],
    [l, front - clip],
  ];
}

// The 0.42 m chamfer stays outside the controller's 0.84 m toe clearance even
// along the diagonal. Taper the underside more steeply to expose each ring.
function floatingHull(batch, bounds, stop, compact) {
  let upper = outline(bounds, 0, 0.42),
    top = 0;
  for (const [height, inset, cut, paint] of [
    [-0.16, 0, 0.42, ink],
    [-0.22, 0, 0.42, neon],
    [-0.46, 0.16, 0.74, steel],
    [-0.55, 0.21, 0.76, ink],
    [-0.67, 0.29, 0.96, beacon],
    [-0.91, 0.62, 1.25, steel],
  ]) {
    const lower = outline(bounds, inset, cut);
    const point = (p, y) => [p[0], y, p[1]];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      batch.quad(
        point(lower[i], height),
        point(lower[j], height),
        point(upper[j], top),
        point(upper[i], top),
        paint
      );
    }
    top = height;
    upper = lower;
  }
  for (let i = 1; i < upper.length - 1; i++) {
    const p = (j) => [upper[j][0], top, upper[j][1]];
    batch.quad(p(0), p(i), p(i + 1), p(i + 1), ink);
  }
  addDockLights(batch, bounds, stop, compact);
}

// A recessed lift core sits below the walkable edge of each urban tower.
function islandHull(batch, [l, r, back, front], index) {
  const x = (l + r) / 2,
    z = (front + back) / 2;
  const w = r - l,
    d = front - back;
  const edge = index % 2 ? beacon : neon;
  const lamp = index % 2 ? neon : beacon;
  const level = 2.52 + (index % 3) * 0.51;
  const plate = (height, thick, inset, paint, pitch = 0) =>
    batch.block(x, height, front - inset, w - 2 * inset, thick, d - 2 * inset, paint, pitch);
  plate(-0.39, 0.34, -0.1, ink);
  plate(-0.245, 0.061, -0.119, edge);
  plate(-level, level - 0.39, 0.14, steel);
  plate(-1.76, 0.89, 0.112, [0.15, 0.014, 0.02, 0.009], 0.54);
  plate(-1.85, 0.09, 0.077, ink);
  plate(-0.88, 0.078, 0.063, ink);
  plate(-level - 0.21, 0.21, 0.03, ink);
  plate(-level - 0.31, 0.1, 0.24, lamp);
  plate(-level - 0.73, 0.42, 0.69, steel);
  plate(-level - 0.99, 0.26, 1.21, ink);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = x + sx * (w / 2 - 0.51),
        pz = z + sz * (d / 2 - 0.51);
      batch.block(px, -level - 0.32, pz + 0.53, 1.06, level - 0.05, 1.06, ink);
      batch.block(px, -level - 0.41, pz + 0.47, 0.94, 0.09, 0.94, edge);
      batch.block(px, -level - 0.81, pz + 0.39, 0.78, 0.4, 0.78, steel);
      batch.block(px, -level - 0.97, pz + 0.27, 0.54, 0.16, 0.54, lamp);
      for (const offset of [-0.21, 0.21]) {
        batch.block(
          px + offset,
          -level + 0.12,
          pz + sz * 0.54 + 0.03,
          0.065,
          level - 0.72,
          0.06,
          edge
        );
      }
    }
  }
}

// The top edge always follows the controller's footprint. Beyond the lip the
// lakeshore flares into submerged rock while the sky islands taper to shards.
function naturalShores(index, compact) {
  const batch = createInkBatch();
  const random = randomSequence(3341 + index);
  const forest = index === 4;
  const shades = forest
    ? [
        [0.12, 0.005, 0.015, 0],
        [0.19, 0.025, 0.035, 0],
        [0.12, 0.073, 0.075, 0.002],
        [0.06, 0.21, 0.17, 0.01],
      ]
    : [
        [0.52, 0.016, 0, 0.003],
        [0.41, 0.071, 0.008, 0.004],
        [0.24, 0.19, 0.048, 0.014],
        [0.13, 0.39, 0.24, 0.043],
      ];

  for (const [i, bounds] of platforms.entries()) {
    const [l, r, back, front] = bounds;
    const centerX = (l + r) / 2,
      centerZ = (back + front) / 2;
    const stop = stops[i + 1];
    const outlinePoints = outline(bounds, 0, suspended.has(stop.path) ? 0.42 : 0);
    const perimeter = [];
    for (let j = 0; j < outlinePoints.length; j++) {
      const [x, z] = outlinePoints[j],
        [endX, endZ] = outlinePoints[(j + 1) % outlinePoints.length];
      const count = Math.ceil(Math.hypot(endX - x, endZ - z) / (compact ? 2.39 : 1.41));
      for (let k = 0; k < count; k++) {
        const u = x + ((endX - x) * k) / count,
          v = z + ((endZ - z) * k) / count;
        const at = (scale, y) => [
          centerX + (u - centerX) * scale,
          y,
          centerZ + (v - centerZ) * scale,
        ];
        const lip = at(1.004, -0.12 - random() * 0.11);
        const wall = at(0.9 + random() * 0.138, -1.05 - random() * 1.26);
        const foot = at(
          forest ? 0.81 + random() * 0.21 : 0.51 + random() * 0.21,
          -2.79 - random() * 1.88
        );
        const root = at(
          forest ? 0.96 + random() * 0.067 : 0.075 + random() * 0.19,
          forest ? -6.83 : -5.32 - random() * 1.68
        );
        perimeter.push([at(1, -0.003), lip, wall, foot, root]);
        if (Math.abs(u - stop.x) < 3.2 && v < back + 0.5) continue;
        // Low clumps along the boundary, with a few drooping fronds over rock.
        for (let leaf = 0; leaf < (compact ? 3 : 6); leaf++) {
          const angle = random() * Math.PI * 2;
          const dx = Math.cos(angle),
            dz = Math.sin(angle);
          const size = 0.14 + random() * 0.33;
          const [px, , pz] = at(1 - random() * 0.023, 0);
          const tip = [px + size * dx, 0.09 + random() * 0.3, pz + size * dz];
          const color = shades[1 + Math.floor(random() * 3)];
          batch.quad(
            [px + dz * 0.051, 0.004, pz - dx * 0.051],
            [px - dz * 0.051, 0.004, pz + dx * 0.051],
            tip,
            [tip[0] + dz * 0.012, tip[1] - 0.033, tip[2] - dx * 0.012],
            color
          );
          if (leaf === 1 && random() < 0.45) {
            const [a, b, c] = tip;
            batch.quad(
              [a - 0.046, b, c],
              [a, b + 0.11, c - 0.03],
              [a + 0.046, b, c],
              [a, b - 0.061, c + 0.037],
              forest ? neon : beacon
            );
          }
        }
        if (random() < 0.42) {
          const [a, b, c] = lip;
          const dx = (a - centerX) * 0.051,
            dz = (c - centerZ) * 0.051;
          batch.quad(
            [a + dz * 0.26, b, c - dx * 0.26],
            [a - dz * 0.26, b, c + dx * 0.26],
            [a + dx, b - 1.2 - random(), c + dz],
            [a + dx, b - 0.77, c + dz],
            shades[2]
          );
        }
      }
    }
    for (let j = 0; j < perimeter.length; j++) {
      const p = perimeter[j],
        q = perimeter[(j + 1) % perimeter.length];
      const lit = p[0][0] < centerX && q[0][2] < centerZ;
      const tone = lit ? 2 : 1;
      batch.quad(p[0], q[0], q[1], p[1], shades[3]);
      batch.quad(p[1], q[1], q[2], p[2], shades[random() > 0.42 ? tone : 0]);
      batch.quad(p[2], q[2], q[3], p[3], shades[random() > 0.6 ? tone : 0]);
      batch.quad(p[3], q[3], q[4], p[4], shades[random() > 0.6 ? 1 : 0]);
    }
  }
  floorPrints(batch, true);
  return batch.build();
}

function deckMesh(batch, compact, palette, grain) {
  const positions = [],
    emitter = [],
    deckEdges = [],
    uv = [],
    color = [],
    indices = [];
  function addDeck(bounds, tint, clip, stop) {
    const [l, r, back, front] = bounds;
    const offset = positions.length / 3;
    const rgb = new T.Color(tint);
    const corners = outline(bounds, 0, clip);
    for (const [x, z] of corners) {
      positions.push(x, 0, z);
      emitter.push(stop.x, back + 0.33);
      deckEdges.push(x - l, r - x, z - back, front - z);
      uv.push(x * 0.68, -z * 0.68);
      color.push(rgb.r, rgb.g, rgb.b);
    }
    for (let j = 1; j < corners.length - 1; j++) indices.push(offset, offset + j, offset + j + 1);
  }
  const tints = [
    0x63849b, 0x75639b, 0x817b92, 0x8c6d7e, 0x827996, 0x6b7a93, 0x776988, 0x578798, 0x82718a,
    0x887c9a, 0x677c9f, 0x985b77,
  ];
  platforms.forEach((bounds, i) => {
    const [l, r, back, front] = bounds;
    const stop = stops[i + 1];
    const floating = suspended.has(stop.path);
    addDeck(bounds, tints[i], floating ? 0.42 : 0, stop);
    if (floating) floatingHull(batch, bounds, stop, compact);
    else islandHull(batch, bounds, i);
    const points = outline(bounds, 0.14, floating ? 0.34 : 0);
    points.forEach((point, j) =>
      paintLine(batch, point, points[(j + 1) % points.length], 0.085, paper)
    );
    for (const x of [l + 0.28, r - 0.28]) {
      for (const z of [back + 0.28, front - 0.28]) {
        const sx = x < l + 1 ? 1 : -1,
          sz = z < back + 1 ? 1 : -1;
        for (let j = 0; j < 6; j++) {
          const d = 0.3 + j * 0.21;
          paintLine(batch, [x + d * sx, z], [x, z + d * sz], 0.081, ink);
        }
      }
    }
  });

  floorPrints(batch);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('deckEdges', new T.Float32BufferAttribute(deckEdges, 4));
  geometry.setAttribute('emitter', new T.Float32BufferAttribute(emitter, 2));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    ...deckTextures(compact),
    roughness: 0.73,
    metalness: 0.39,
    normalScale: new T.Vector2(0.72, 0.72),
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => wetDeck(shader, palette, grain);
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Walkable deck plates';
  mesh.receiveShadow = true;
  return mesh;
}

function buildStreets(batch, compact) {
  const { block } = batch;
  const random = randomSequence(214);
  const ground = [0.18, 0.012, 0, 0.003];
  // Service streets, sidewalks, crosswalks and lights below the floating district.
  const y = streetY;
  batch.quad([-52, y, 36], [52, y, 36], [52, y, -72], [-52, y, -72], ground);
  for (const z of roads) {
    for (const edge of [-1.4, 1.4])
      paintLine(batch, [-33, z + edge], [33, z + edge], 0.065, concrete, y + 0.02);
    for (let x = -32; x <= 32; x += 2)
      paintLine(batch, [x, z], [x + 0.85, z], 0.04, paper, y + 0.03);
    for (let x = -25; x <= 25; x += 7) {
      block(x, y, z + 1.56, 0.075, 1.62, 0.075, ink);
      block(x, y + 1.6, z + 1.55, 0.1, 0.07, 0.48, ink);
      block(x, y + 1.51, z + 1.21, 0.23, 0.08, 0.17, [0, 0.38, 0.015, 1.18]);
      paintLine(
        batch,
        [x - 0.58, z + 1.02],
        [x + 0.58, z + 1.02],
        0.65,
        [0.04, 0.034, 0, 0.023],
        y + 0.012
      );
    }
    for (const x of [-5, 4.5]) {
      for (let dz = -1.1; dz <= 1.2; dz += 0.34)
        paintLine(batch, [x, z + dz], [x + 0.94, z + dz], 0.17, concrete, y + 0.04);
    }
  }
  const shadows = [
    [0.13, 0.009, 0.002, 0.003],
    [0.24, 0.016, 0.002, 0.007],
    [0.32, 0.004, 0.01, 0.009],
  ];
  for (let x = -30; x < 31; x += 4.7)
    for (let row = -49; row < 17; row += 5) {
      const near = x > -17 && x < 20;
      if (near && row < 11 && row > -47) continue;
      // Keep the southern camera orbit clear, preserving the other seeded blocks.
      const z = near && row >= 11 ? row + 16 : row;
      const style = Math.floor(random() * 3);
      const skylineGap = z === -49 && x > -15 && x < 11;
      const h = skylineGap ? 6.6 + random() * 3.4 : 8.5 + random() * 8.35 + (style === 2 ? 3 : 0);
      const w = 3.2 + random() * 0.8;
      const color = shadows[style];
      block(x, y, z, w, h, 3.9, color, 0.32 + style * 0.1);
      const top = y + h;
      if (style === 0) {
        block(x, top, z - 0.5, w * 0.8, 0.77, 2.9, color, 0.36);
        block(x, top + 0.77, z - 0.9, w * 0.49, 0.58, 1.3, ink);
      } else if (style === 1) {
        for (let j = 0; j < (compact ? 2 : 5); j++)
          block(x, top - 0.13 - j * 1.33, z + 0.05, w + 0.11, 0.067, 4.03, steel);
        block(x + 0.53, top, z - 0.78, w * 0.39, 0.36, 1.28, ink);
      } else {
        const trim = random() < 0.5 ? beacon : neon;
        block(x, top - 0.26, z + 0.02, w + 0.04, 0.091, 3.94, trim);
        block(x, top, z - 0.24, w * 0.84, 1.23, 3.4, ink);
        for (const side of [-1, 1])
          block(x + (side * w) / 2, top - 5.72, z + 0.035, 0.058, 5.46, 0.065, trim);
      }
      if (!compact && random() > 0.48) {
        block(x, y + h + 0.68, z - 1, 0.046, 1.6, 0.046, ink);
        block(x, y + h + 2.28, z - 1, 0.085, 0.12, 0.085, beacon);
      }
    }
  // These sites rise from the street. The five suspended sites retain open
  // sky beneath their rims, with only the street market many metres below.
  const towers = platforms.filter((_, i) => !suspended.has(stops[i + 1].path));
  for (const [i, [l, r, back, front]] of platforms.entries()) {
    const { path } = stops[i + 1];
    if (suspended.has(path)) continue;
    const x = (l + r) * 0.5,
      w = r - l - 2.14,
      d = front - back - 2.04;
    const top = -2.94 - (i % 3) * 0.51;
    const tint = i % 2 ? beacon : neon;
    block(x, y, front - 1.02, w, top - y, d, shadows[i % 3], 0.43);
    for (const side of [-1, 1]) {
      const pilaster = x + side * (w / 2 - 0.31);
      block(pilaster, y, front - 0.86, 0.27, top - y, d + 0.32, ink);
      block(pilaster, y + 1.75, front - 0.84, 0.064, top - y - 1.75, 0.048, tint);
    }
    for (const h of [y + 1.94, top - 0.64])
      block(x, h, front - 0.94, w + 0.14, 0.14, d + 0.16, steel);
    if (path === '/cv' || path === '/ngl') {
      // A scored résumé spine and a folded envelope on the opposite tower.
      const v = front - 0.91;
      if (path === '/cv') {
        block(x - 1.62, top - 4.5, v, 0.16, 3.36, 0.19, tint);
        for (let j = 0; j < 5; j++)
          batch.banner(
            x - 1.1,
            top - 1.54 - j * 0.59,
            v,
            3.13 - (j % 3) * 0.61,
            0.128,
            j === 0 ? tint : concrete
          );
      } else
        for (const s of [-1, 1]) {
          const u = x + s * 2.52;
          batch.quad(
            [u, top - 1.7, v],
            [x, top - 3.26, v],
            [x, top - 3.53, v],
            [u, top - 1.97, v],
            tint
          );
        }
    }
  }
  for (const [i, z] of [-37.1, -22.3, -10.75, 2.68].entries()) {
    for (const [j, x] of [-13.1, -8.6, -1.2, 3.1, 10.6, 15.3].entries()) {
      if (i === 3 && Math.abs(x) < 6) continue;
      const h = 2.25 + random() * 2.29;
      const depth = i < 2 ? 6.8 : 3.91;
      if (
        towers.some(
          ([l, r, b, f]) => x + 2 > l + 1 && x - 2 < r - 1 && z > b + 1 && z - depth < f - 1
        )
      )
        continue;
      const accent = (i + j) % 3 ? [0.05, 0.54, 0, 0.034] : [0, 0, 0.73, 0.046];
      block(x, y, z, 3.88, h, depth, shadows[i % 3], 0.51);
      block(x, y + h - 0.1, z + 0.04, 3.96, 0.11, depth + 0.08, accent, 0, ink);
      if (!compact) {
        block(x + 0.66, y + h + 0.01, z - 0.65, 1.13, 0.44, 1.86, steel);
        paintLine(
          batch,
          [x - 1.64, z - 0.21],
          [x - 1.64, z - depth + 0.21],
          0.061,
          accent,
          y + h + 0.025
        );
      }
    }
  }
  // The loft remains the visual anchor in the centre of the city.
  block(0, y, 4.2, 11, 12.9, 9, steel, 0.54);
}

// Repeat a short convoy instead of simulating individual cars. At the loop
// boundary each vehicle lands exactly on its neighbour's previous position.
function trafficLane(direction, material, compact) {
  const batch = createInkBatch();
  const random = randomSequence(117 + direction);
  const run = 18;
  const headlight = [0.45, 0.22, 0.04, 2.1];
  const brake = [0.01, 2.6, 0, 0];
  const y = streetY + 0.08;
  for (const road of roads) {
    const z = road + direction * 0.81;
    const phase = random() * 6;
    for (let j = 0; j < (compact ? 2 : 3); j++) {
      const start = phase + j * 5.65 + random() * 1.7;
      const width = 1.02 + random() * 0.59;
      const color = [0.11, 0.014, 0.023, 0.036 + random() * 0.17];
      for (let k = -3; k <= 2; k++) {
        const x = start + k * run;
        const front = x + direction * width * 0.5,
          back = x - direction * width * 0.5;
        batch.block(x, y, z + 0.26, width, 0.24, 0.52, color);
        batch.block(x - direction * 0.03, y + 0.24, z + 0.225, width * 0.58, 0.121, 0.45, ink);
        paintLine(
          batch,
          [front, z],
          [front + 1.35 * direction, z],
          0.37,
          [0.03, 0.028, 0.021, 0.121],
          y - 0.014
        );
        for (const side of [-0.18, 0.18]) {
          paintLine(
            batch,
            [front, z + side],
            [front - direction * 0.13, z + side],
            0.126,
            headlight,
            y + 0.244
          );
          paintLine(
            batch,
            [back, z + side],
            [back - direction * 0.59, z + side],
            0.068,
            brake,
            y + 0.21
          );
        }
      }
    }
  }
  const mesh = new T.Mesh(batch.build(), material);
  mesh.name = direction > 0 ? 'Eastbound traffic' : 'Westbound traffic';
  const speed = direction > 0 ? 4.6 : -3.5;
  return {
    mesh,
    update(seconds) {
      mesh.position.x = (seconds * speed) % run;
    },
  };
}

/** Decks and dock lighting outlive the urban layers in the two open biomes. */
export function createDistrict({ compact, invalidate = () => {} }) {
  const root = new T.Group();
  root.name = 'Rooftop district';
  const batch = createInkBatch();
  const fixtures = createInkBatch();
  const style = createInkMaterial();
  buildStreets(batch, compact);
  const grain = surfaceGrain();
  const decks = deckMesh(fixtures, compact, style.material.uniforms, grain);
  const docks = new T.Mesh(fixtures.build(), style.material);
  const supports = new Map([[0, docks.geometry]]);
  docks.name = 'Dock lights and supports';
  let active = true;
  const refresh = () => {
    if (active) invalidate();
  };
  const cancelMaps =
    !compact && typeof document !== 'undefined' ? loadAsphalt(decks.material, refresh) : undefined;
  addLandmarks(batch, compact);
  const blocks = new T.Mesh(batch.build(), style.material);
  blocks.name = 'Street architecture';
  const traffic = [
    trafficLane(1, style.material, compact),
    trafficLane(-1, style.material, compact),
  ];
  const urban = new T.Group();
  urban.name = 'Urban district';
  urban.add(blocks, ...traffic.map((lane) => lane.mesh));
  root.add(decks, docks, urban);
  return {
    root,
    setRole(role) {
      const index = role.id;
      style.setRole(role);
      urban.visible = index !== 4 && index !== 5;
      const key = urban.visible ? 0 : index;
      if (!supports.has(key)) supports.set(key, naturalShores(index, compact));
      docks.geometry = supports.get(key);
    },
    update(seconds, pulse) {
      style.update(seconds, pulse);
      if (urban.visible) for (const lane of traffic) lane.update(seconds);
    },
    dispose() {
      active = false;
      cancelMaps?.();
      grain.dispose();
      decks.material.map.dispose();
      decks.material.normalMap.dispose();
      decks.material.roughnessMap?.dispose();
      decks.material.dispose();
      style.material.dispose();
      for (const geometry of supports.values()) geometry.dispose();
      supports.clear();
      root.traverse((mesh) => {
        if (mesh !== docks) mesh.geometry?.dispose();
      });
      root.clear();
    },
  };
}
