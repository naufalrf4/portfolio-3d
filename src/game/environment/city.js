import * as T from 'three';
import { buildSkyline } from './skyline.js';
import { buildLandscape, landscapeMaterial } from './biomes.js';

// Dusk, upper sky and celestial bearing. These also tint the glazing and
// atmospheric depth of the neighbourhood, including the streets below.
const skies = [
  ['#c13968', '#27103d', -0.255, 0.008],
  ['#639df0', '#0b2149', 0.43, 0.075],
  ['#f07727', '#330f32', -0.42, 0.048],
  ['#8034bf', '#241149', 0.24, 0.118],
  ['#256778', '#070d29', -0.14, 0.066],
  ['#ffb557', '#863b88', -0.314, 0.096],
];

// The plate is an infinitely distant sky. The streets below are solid geometry,
// so the angle of the camera and the reflection both reveal different facades.
const skyVertex = /* glsl */ `
  varying vec3 direction;
  void main() {
    direction = position;
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = clip.xyww;
  }
`;

const skyFragment = /* glsl */ `
  uniform sampler2D grain;
  uniform vec3 primary, secondary;
  uniform vec3 sun, horizon, twilight;
  uniform int universe;
  uniform float pulse;
  varying vec3 direction;

  float hairline(float value, float width) {
    return 1.0 - smoothstep(0.0,width,abs(value));
  }

  void main() {
    vec3 ray = normalize(direction);
    float d = length(ray - sun);
    vec2 uv = vec2(ray.x*sun.z-ray.z*sun.x,ray.y-sun.y);
    float width = max(fwidth(d), 0.00035);
    float radius = (universe == 4 ? 0.059 : universe == 5 ? 0.146 : 0.142) + pulse * 0.012;
    float disc = 1.0 - smoothstep(radius - width, radius + width, d);

    // Stepped, stretched cloud shapes mimic separate plates of screenprint ink.
    float axis = ray.x * 0.83 + ray.z * 0.36;
    vec2 p = vec2(axis * 0.21, ray.y + axis * 0.055) + float(universe) * 0.13;
    float cloud = texture2D(grain, p * 0.24).r * 0.55
      + texture2D(grain, p * 0.72).r * 0.30
      + texture2D(grain, p * 1.90).r * 0.15;
    float height = smoothstep(-0.085,0.255,ray.y);
    vec3 ink = mix(horizon,twilight,height);
    ink += primary * 0.46 * exp(-d * 7.0);
    ink += primary * 0.10 * smoothstep(0.46,0.52,cloud);
    ink *= 1.0 - 0.55 * smoothstep(0.515,0.545,cloud);
    ink *= 1.0 - 0.61 * smoothstep(0.62,0.66,cloud);
    vec3 sunInk = primary * (1.24 + 0.5 * pulse) + vec3(0.09,0.012,0.002);

    if (universe == 1) {
      // Frozen city. An eclipsed disk and a receding lattice overhead.
      vec2 lattice = ray.xz / (0.12 + max(ray.y,0.0)) * 1.9;
      vec2 footprint = max(fwidth(lattice),vec2(0.001));
      vec2 lines = 1.0 - smoothstep(vec2(0.0),footprint,abs(fract(lattice)-0.5));
      ink += primary * max(lines.x,lines.y) * 0.13 * height;
      sunInk = mix(twilight * 0.6,primary * 2.25,pow(min(d/radius,1.0),10.0));
      sunInk += secondary * 0.17 * smoothstep(-radius,radius,-uv.y);
      ink += primary * 0.58 * hairline(d-radius-0.026,width*2.0);
    } else if (universe == 2) {
      // Smelting furnaces. Smoke catches the amber skylight from below.
      float plume = texture2D(grain,vec2(axis*0.47 - ray.y*0.11,ray.y*0.09)).r;
      ink *= 1.0 - 0.64 * smoothstep(0.45,0.79,plume+0.23*cloud)*(1.0-height);
      ink += primary * 0.36 * (1.0-height) * smoothstep(0.39,0.63,plume);
      sunInk = mix(primary,vec3(2.9,1.48,0.29),smoothstep(-0.13,0.07,uv.y));
      disc *= 1.0 - smoothstep(0.56,0.67,cloud)*0.86;
    } else if (universe == 3) {
      // A tilted orbital line passes behind the planet on its upper arc.
      vec2 tilt = mat2(0.97,0.243,-0.243,0.97)*uv;
      float orbit = length(tilt * vec2(1.0,5.2));
      float rail = hairline(orbit-0.286,width*4.0) + hairline(orbit-0.239,width*9.0);
      rail *= 1.0 - smoothstep(0.42,0.47,d);
      sunInk = mix(0.26*twilight,primary*1.68,smoothstep(-0.112,0.1,uv.y-uv.x*0.61));
      ink += secondary * rail;
      sunInk += secondary * rail * step(tilt.y,0.0);
    } else if (universe == 4) {
      // The aurora is anchored to the sphere so the curtains stay put on orbit.
      ink = mix(horizon,twilight,smoothstep(-0.035,.16,ray.y));
      ink += vec3(.02,.26,.39)*exp(-d*17.);
      float crest = 0.082 + 0.041*sin(axis*11.) + 0.028*sin(axis*21.);
      float curtain = ray.y - crest;
      float threads = texture2D(grain,vec2(axis*1.63+ray.y*0.29,0.41)).r;
      float falloff = exp(-abs(curtain) * (curtain < 0.0 ? 105.0 : 13.0));
      ink += mix(vec3(.038,.71,.41),vec3(.087,.29,.96),smoothstep(0.,0.105,curtain)) * falloff * (0.22+threads*0.78);
      ink += secondary * 0.24 * exp(-abs(curtain-0.091+0.027*sin(axis*18.))*51.);
      vec2 stars=vec2(axis,ray.y)*95.;
      float speck=texture2D(grain,(floor(stars)+.5)/128.).r;
      ink+=vec3(.51,.98,1.23)*step(.976,speck)*hairline(length(fract(stars)-.5),.21);
      sunInk=vec3(1.28,2.73,2.4);
      disc *= smoothstep(radius-width,radius+width,length(uv+vec2(0.026,-0.008)));
    } else if (universe == 5) {
      // Corals and gold around a banded giant and its two wide orbital rings.
      ink=mix(horizon,twilight,smoothstep(-.067,.39,ray.y));
      ink+=vec3(.97,.44,.14)*exp(-d*5.);
      ink+=vec3(.42,.19,.25)*smoothstep(.49,.59,cloud);
      vec2 tilt=mat2(.925,-.38,.38,.925)*uv;
      float orbit=length(tilt*vec2(1.,4.9));
      float band=smoothstep(.196,.206,orbit)*(1.-smoothstep(.252,.267,orbit));
      float ring=(band+hairline(orbit-.29,width*6.)+hairline(orbit-.183,width*5.))*(1.-smoothstep(.38,.42,d));
      vec3 gold=vec3(1.82,1.07,.42)*ring;
      float stripe=sin(tilt.y*167.+tilt.x*8.+cloud);
      sunInk=mix(vec3(.18,.033,.196),vec3(1.85,.41,.13),smoothstep(-.075,.115,uv.y+.6*uv.x));
      sunInk*=.85+.13*stripe+.13*cloud;
      sunInk+=vec3(1.35,.82,.47)*pow(min(1.,d/radius),21.);
      ink+=gold;
      sunInk+=gold*step(tilt.y,0.);
    }

    // A hairline of displaced cyan ink along the rim and sparse dot shading.
    float rim = abs(length(ray - sun - vec3(0.004,0.0,0.0)) - radius - 0.004);
    ink += secondary * (1.0 - smoothstep(0.0,width * 1.45,rim)) * 0.75;
    vec2 dots = fract(mat2(0.8,0.6,-0.6,0.8) * gl_FragCoord.xy / 5.0) - 0.5;
    float stipple = 1.0 - smoothstep(0.08,0.27,length(dots));
    ink *= 1.0 - 0.46 * stipple;
    sunInk *= 1.0 - 0.24 * stipple * smoothstep(0.0,0.14,-ray.y);
    gl_FragColor = vec4(mix(ink,sunInk,disc),1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const blockVertex = /* glsl */ `
  attribute vec4 paint;
  attribute vec3 panes;
  uniform vec3 primary, secondary;
  varying vec3 wall;
  varying vec3 grid;
  varying vec3 worldPos;
  varying vec3 face;
  void main() {
    wall = vec3(0.048,0.021,0.105) * paint.x
      + primary * paint.y + secondary * paint.z + vec3(paint.w);
    grid = panes;
    worldPos = (modelMatrix * vec4(position,1.0)).xyz;
    face = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
  }
`;

const blockFragment = /* glsl */ `
  varying vec3 wall;
  varying vec3 grid;
  varying vec3 worldPos;
  varying vec3 face;
  uniform vec3 primary, secondary;
  uniform vec3 sun, horizon, twilight;
  uniform int universe;
  uniform float pulse;
  float hash(vec2 id) {
    vec3 a = fract(vec3(id.xyx) * vec3(0.1031,0.1030,0.0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x+a.y)*a.z);
  }
  void main() {
    vec3 color = wall;
    float distanceToEye = 1.0 / gl_FragCoord.w;
    vec3 sight = normalize(worldPos - cameraPosition);
    float sunset = max(0.,dot(sight,sun));
    if (grid.z == 0.0 && max(color.r,max(color.g,color.b)) < 0.32) {
      float rim = 1.0 - min(1.0,abs(dot(sight,face)));
      color *= 0.7 + 0.2 * face.y + 0.18 * face.z;
      color += (0.029*secondary+0.014*primary) * rim*rim*rim;
    }
    if (grid.z > 0.0) {
      vec2 cell = floor(grid.xy);
      float unit = hash(cell + grid.z);
      float floorLight = hash(vec2(cell.y,grid.z));
      float office = hash(vec2(grid.z,0.1));
      vec2 uv = fract(grid.xy);
      vec2 aa = clamp(fwidth(grid.xy) * 0.5, vec2(0.001), vec2(0.33));
      vec2 inset = abs(uv - 0.5);
      vec2 extent = mix(vec2(0.33,0.26),vec2(0.47,0.4),office);
      vec2 pane = 1.0 - smoothstep(extent - aa, extent + aa, inset);
      float glass = pane.x * pane.y;

      // Mirror the dusk gradient in the curtain walls as the camera orbits.
      float edge = pow(1.0 - min(1.,abs(dot(sight,face))),3.0);
      vec3 reflected = reflect(sight,face);
      float gloss = smoothstep(-0.32,0.24,reflected.y);
      float lampBand = 1.0 - smoothstep(0.,0.19,abs(reflected.y+0.09));
      vec3 dusk = twilight * 0.41 + secondary * 0.043 * gloss;
      dusk += (primary * 0.09 + horizon * 0.23) * lampBand;
      color *= 0.37 + 0.38 * floorLight + 0.25 * uv.y;
      color = mix(color,dusk*(0.36+edge),glass);
      color += edge*secondary*0.046;

      // A whole floor shares a colour temperature. Individual suites have
      // shades, partitions and their own ceiling light. Fade subpixel mullions.
      float occupied = step(0.83-floorLight*0.42,unit);
      float cool = step(0.47,hash(vec2(grid.z*3.0,cell.y)));
      vec3 lamp = mix(vec3(1.0,0.49,0.15),vec3(0.39,0.76,1.0),cool);
      vec3 signs = mix(primary,secondary,step(0.46,office));
      lamp = mix(lamp,signs,universe == 0 ? 0.20 : 0.41);
      // Vertical server aisles, foundry vents or horizontal transit strips.
      float row = universe == 1 || universe == 4 ? cell.x : cell.y;
      float strip = step(0.93,hash(vec2(row,grid.z+2.0))) * step(0.55,office);
      lamp = mix(lamp,signs * 1.41,strip);
      occupied = max(occupied,strip);
      float partitions = smoothstep(0.012,0.055,inset.x) * smoothstep(0.014,0.045,abs(uv.y-0.68));
      float shade = mix(0.12,1.0,step(uv.y,0.52+0.46*hash(cell.yx-grid.z)));
      float detail = 1.-smoothstep(0.035,0.16,max(aa.x,aa.y));
      float room = mix(0.69,partitions*shade*(0.26+uv.y),detail);
      float emission = 0.26 + 1.8 * unit*unit*unit*unit;
      color += lamp * glass * occupied * room * emission * (1.0 + pulse * 0.4);
    }
    float haze = smoothstep(9.0,92.0,distanceToEye);
    float low = 1.0 - smoothstep(-14.0,3.0,worldPos.y);
    vec3 fog = twilight*0.78 + horizon*0.09 + primary * (0.013 + 0.19*pow(sunset,18.0));
    color = mix(color,fog,haze*0.69);
    color += low*low*(0.018*secondary+0.041*primary)*smoothstep(0.,16.,distanceToEye);
    gl_FragColor = vec4(color,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function cloudGrain() {
  const random = randomSequence(910);
  const pixels = Uint8Array.from({ length: 128 * 128 }, () => random() * 256);
  const texture = new T.DataTexture(pixels, 128, 128, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Signs share the display's palette and respond only to a deliberate role change.
export function createInkMaterial() {
  const uniforms = {
    primary: { value: new T.Color('#ff493e') },
    secondary: { value: new T.Color('#6efff6') },
    universe: { value: 0 },
    horizon: { value: new T.Color(skies[0][0]) },
    twilight: { value: new T.Color(skies[0][1]) },
    sun: { value: new T.Vector3(skies[0][2], skies[0][3], -1).normalize() },
    pulse: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: blockVertex,
    fragmentShader: blockFragment,
    side: T.DoubleSide,
  });
  return {
    material,
    setRole(role) {
      const index = role.id;
      const [horizon, twilight, x, y] = skies[index];
      uniforms.universe.value = index;
      uniforms.horizon.value.set(horizon);
      uniforms.twilight.value.set(twilight);
      uniforms.sun.value.set(x, y, -1).normalize();
      uniforms.primary.value.set(role.primary);
      uniforms.secondary.value.set(role.secondary);
    },
    update(_seconds, pulse) {
      uniforms.pulse.value = pulse;
    },
  };
}

export const ink = [0.046, 0, 0, 0];
export const rim = [0.32, 0.09, 0, 0];
export const neon = [0, 0, 1.45, 0];
export const beacon = [0, 1.9, 0, 0.04];

// Pack all the architecture with the same ink treatment into one draw.
export function createInkBatch() {
  const positions = [],
    paints = [],
    panes = [],
    indices = [];
  // Paint channels measure violet shadow, role ink, secondary ink and paper.

  function quad(a, b, c, d, color, u = 0, v = 0) {
    const offset = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    paints.push(...color, ...color, ...color, ...color);
    const id = u ? 1 + offset * 0.026 : 0;
    panes.push(0, 0, id, u, 0, id, u, v, id, 0, v, id);
    indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
  }

  function block(x, y, z, w, h, depth, color, pitch = 0, cap = color) {
    const l = x - w / 2,
      r = x + w / 2,
      top = y + h,
      rear = z - depth;
    const side = color.map((value) => value * 0.45);
    const cols = pitch ? Math.ceil(w / pitch) : 0;
    const rows = pitch ? Math.ceil((h / pitch) * 0.8) : 0;
    const sideCols = pitch ? Math.ceil(depth / pitch) : 0;
    quad([l, y, z], [r, y, z], [r, top, z], [l, top, z], color, cols, rows);
    quad([r, y, z], [r, y, rear], [r, top, rear], [r, top, z], side, sideCols, rows);
    quad([l, y, rear], [l, y, z], [l, top, z], [l, top, rear], side, sideCols, rows);
    quad([r, y, rear], [l, y, rear], [l, top, rear], [r, top, rear], color, cols, rows);
    quad([l, top, z], [r, top, z], [r, top, rear], [l, top, rear], cap);
  }

  function banner(x, y, z, w, h, color) {
    quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], color);
  }

  function build() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('paint', new T.Float32BufferAttribute(paints, 4));
    geometry.setAttribute('panes', new T.Float32BufferAttribute(panes, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  return { quad, block, banner, build };
}

function skyline(compact) {
  const random = randomSequence(8807);
  const batch = createInkBatch();
  const { block, banner } = batch;
  // Three nested belts surround the entire playable district. A clear sight
  // line through the north-west blocks frames the monument from the loft.
  const layers = [
    { radius: 35, width: 3.25, height: 0.5, color: [0.17, 0.006, 0, 0] },
    { radius: 44, width: 4.1, height: 3, color: [0.35, 0.017, 0, 0] },
    { radius: 56, width: 5.25, height: 6.2, color: [0.55, 0.029, 0, 0] },
    { radius: 69, width: 3.35, height: 5.3, color: [0.42, 0.018, 0.007, 0] },
  ];
  for (const { radius, width, height, color } of layers) {
    for (let side = 0; side < 4; side++) {
      let left = -radius;
      while (left < radius) {
        const w = width * (0.56 + random() * 0.79);
        const distance = (side < 2 ? 1 : -1) * (radius + random() * 1.5);
        const lateral = left + w / 2;
        const x = side % 2 ? distance : lateral;
        const z = -20 + (side % 2 ? lateral : distance) + (side === 0 ? 17 : 0);
        left += w + 0.26;
        let top = height + random() * 7 - 3.5;
        if (Math.abs(x - 0.25 * z) < -0.08 * z) top -= radius === 69 ? 5 : 8;
        const tone = 0.74 + random() * 0.52;
        const face = color.map((value) => value * tone);
        const cols = 5 + Math.floor(random() * 8);
        const pitch = compact && radius >= 56 ? 0 : w / cols;
        block(x, -17, z, w, top + 17, w * 0.69, face, pitch, rim);
        if (radius === 69) continue;
        if (random() < 0.82) block(x, top, z - 0.16, w * 0.64, w * 0.23, w * 0.46, face);
        if (random() < 0.4) {
          const h = w * (0.3 + random() * 0.5);
          banner(x, top, z - 0.12, 0.07, h, ink);
          banner(x - 0.04, top + h, z - 0.11, 0.15, 0.09, beacon);
        }
        if (random() < 0.38) {
          const light = random() < 0.5 ? neon : beacon;
          banner(x - w * 0.45, top - w * 1.4, z + 0.04, 0.075, w * 1.39, light);
          banner(x - w * 0.45, top - w * 1.4, z - w * 0.69 - 0.04, 0.075, w * 1.39, light);
        }
      }
    }
  }

  // Sloping crowns break up the horizontal roof line. Keep these towers
  // outside the sun's sight line so the landmark remains visible from inside.
  const steelBlue = [0.16, 0, 0.048, 0.01];
  for (const [x, z, w, top] of [
    [-22, -52, 4.1, 9.3],
    [11, -67, 4.4, 11.9],
    [27, -40, 3.7, 8.5],
    [-28, 29, 3.6, 9.1],
    [28, 31, 4.2, 10.8],
  ]) {
    const glass = [0.09, 0.003, 0.004, 0.01];
    const half = w / 2;
    block(x, -14, z, w, top + 14, w * 0.77, glass, 0.43);
    for (const faceZ of [z + 0.03, z - w * 0.77 - 0.03]) {
      batch.quad(
        [x - half, top, faceZ],
        [x + half, top, faceZ],
        [x + half, top + 2.2, faceZ],
        [x - half, top + 0.35, faceZ],
        ink
      );
      batch.quad(
        [x - half, top + 0.29, faceZ + 0.02],
        [x + half, top + 2.14, faceZ + 0.02],
        [x + half, top + 2.2, faceZ + 0.02],
        [x - half, top + 0.35, faceZ + 0.02],
        neon
      );
      for (let i = 0; i <= 4; i++)
        banner(x - half + (w * i) / 4 - 0.034, top - 8, faceZ, 0.068, 8, steelBlue);
    }
    block(x + half - 0.08, top, z, 0.16, 2.18, 0.77 * w, steelBlue);
    block(x + half - 0.14, top + 2.15, z - 0.1, 0.055, 1.38, 0.055, ink);
    block(x + half - 0.16, top + 3.53, z - 0.06, 0.13, 0.13, 0.13, beacon);
  }

  // Monas. A flared cup at the base, a tapering concrete shaft and a gilded flame.
  const mx = 0,
    mz = 0;
  function quad(a, b, c, d, color) {
    const project = ([x, y, z]) => [x * 2.65 - 13.2, y * 2.65 - 3.3, z - 53];
    batch.quad(project(a), project(b), project(c), project(d), color);
  }
  function trim(x, y, z, w, h, color) {
    quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], color);
  }
  const stone = [0.32, 0.052, 0.01, 0.015];
  function tier(y0, y1, w0, w1, color) {
    quad([mx - w0, y0, mz], [mx + w0, y0, mz], [mx + w1, y1, mz], [mx - w1, y1, mz], color);
  }
  tier(-4, -1.45, 1.4, 0.57, ink);
  tier(-1.45, -0.96, 0.57, 1.46, ink);
  trim(mx - 1.46, -0.96, mz, 2.92, 0.05, rim);
  tier(-0.91, 2.88, 0.243, 0.11, ink);
  quad(
    [mx + 0.12, -0.91, mz + 0.01],
    [mx + 0.24, -0.91, mz + 0.01],
    [mx + 0.11, 2.88, mz + 0.01],
    [mx + 0.058, 2.88, mz + 0.01],
    stone
  );
  tier(2.88, 3.06, 0.15, 0.43, ink);
  trim(mx - 0.43, 3.06, mz, 0.86, 0.105, ink);
  trim(mx - 0.19, 3.165, mz, 0.38, 0.13, stone);
  const flame = [0, 1.22, 0.03, 0.41];
  tier(3.295, 3.54, 0.09, 0.17, flame);
  quad(
    [mx - 0.17, 3.54, mz],
    [mx + 0.17, 3.54, mz],
    [mx - 0.04, 3.93, mz],
    [mx - 0.13, 4.08, mz],
    flame
  );

  return batch.build();
}

/** Three draws, independent of how many pilots have been visited. */
export function createCity({ compact }) {
  const root = new T.Group();
  root.name = 'Pilot environment';
  const style = createInkMaterial();
  const uniforms = {
    ...style.material.uniforms,
    grain: { value: cloudGrain() },
    seconds: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.BoxGeometry(),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: T.BackSide,
      depthWrite: false,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  const buildings = new T.Mesh(skyline(compact), style.material);
  const landscape = landscapeMaterial(uniforms);
  const views = new Map();
  function skylineFor(index) {
    if (!views.has(index))
      views.set(
        index,
        index >= 4
          ? buildLandscape(index, compact, randomSequence(956 + index))
          : buildSkyline(createInkBatch(), index, compact)
      );
    return views.get(index);
  }
  const landmarks = new T.Mesh(skylineFor(0), style.material);
  landmarks.name = 'Pilot skyline';
  root.add(sky, buildings, landmarks);

  return {
    root,
    setRole(role) {
      const index = role.id;
      style.setRole(role);
      buildings.visible = index < 4;
      landmarks.material = index < 4 ? style.material : landscape;
      landmarks.geometry = skylineFor(index);
    },
    update(seconds, pulse) {
      style.update(seconds, pulse);
      uniforms.seconds.value = seconds;
    },
    dispose() {
      for (const layer of [sky, buildings]) {
        layer.geometry.dispose();
        layer.material.dispose();
      }
      for (const geometry of views.values()) geometry.dispose();
      landscape.dispose();
      views.clear();
      uniforms.grain.value.dispose();
      root.clear();
    },
  };
}
