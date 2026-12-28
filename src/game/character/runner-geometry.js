import { asset } from '../../shared/assets.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const origin = [0, 0, 0];
const up = new T.Vector3(0, 1, 0);
const polar = (a, exponent) => Math.sign(a) * Math.pow(Math.abs(a), exponent);

// The source portrait is a 400px crop. Eye and mouth motion is restricted to
// its landmarks, leaving the wire frames, bridge, hairline and jaw untouched.
const expressionShader = `
  uniform sampler2D avatar;
  uniform bool hasPortrait;
  uniform vec4 expression;
  vec4 portraitInk(vec2 uv) {
    vec2 p = vec2(uv.x, 1. - uv.y) * 400.;
    vec2 center = p.x < 201. ? vec2(119.,192.) : vec2(285.,199.);
    vec2 eye = (p - center) / vec2(42.,22.);
    float eyeMask = 1. - smoothstep(.78,1.15,length(eye));
    vec2 mouth = (p - vec2(198.,314.)) / vec2(68.,39.);
    float smile = expression.w * (1. - smoothstep(.47,1.,length(mouth)));
    p -= eyeMask * expression.yz;
    p.y += smile * (mouth.x * mouth.x * 19. - mouth.y * 8.);
    // Printed ink under the wire glasses keeps the model expressive while the
    // owner's portrait is loading, including when the texture is unavailable.
    if (!hasPortrait) {
      vec2 pupil = (p - center) / vec2(11.,mix(16.,3.,expression.x));
      float eyes = 1. - smoothstep(.8,1.05,length(pupil));
      float curve = abs(p.y - 316. + 7.*mouth.x*mouth.x);
      float lips = (1.-smoothstep(2.,4.,curve))*(1.-smoothstep(.48,.58,abs(mouth.x)));
      return vec4(.022,.01,.019,max(eyes,lips));
    }
    p.x -= smile * mouth.x * 6.;
    vec4 paint = texture2D(avatar, vec2(p.x,400. - p.y) / 400.);
    if (expression.x > .001 && abs(eye.x) < 1.09 && abs(eye.y) < 1.43) {
      // Upper lid sweeps down further than the lower one rises. Skin is
      // sampled under the eye so the light on the two lids stays asymmetric.
      float curve = sqrt(max(.0, 1. - eye.x * eye.x));
      float upper = mix(-1.38 * curve - .15,.37 * curve, expression.x);
      float lower = mix(1.26 * curve + .14,.37 * curve, expression.x);
      float seam = 1. - smoothstep(.034,.116,abs(eye.y - upper));
      float mask = 1. - smoothstep(.98,1.12,length(eye * vec2(1.,.76)));
      float shut = max(1. - smoothstep(upper-.04,upper+.04,eye.y),smoothstep(lower-.04,lower+.04,eye.y));
      vec3 lid = texture2D(avatar,vec2(uv.x,1. - (center.y+33.)/400.)).rgb;
      lid *= .91 + .13*eye.y;
      paint.rgb = mix(paint.rgb, lid, mask * shut * smoothstep(.0,.55,expression.x));
      paint.rgb = mix(paint.rgb, vec3(.043,.012,.015), mask*seam*expression.x);
    }
    return paint;
  }
`;

// A tailored silhouette is a stack of offset cross sections, from hem to collar.
// Each section specifies height, two radii, and optional lateral and depth offsets.
function sections(profile, sides, power) {
  const vertices = [],
    indices = [];
  for (const [row, [y, width, depth, x = 0, z = 0]] of profile.entries()) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      vertices.push(
        x + width * polar(Math.sin(a), power),
        y,
        z + depth * polar(Math.cos(a), power)
      );
      if (!row) continue;
      const lower = (row - 1) * sides;
      const p = lower + i,
        q = lower + ((i + 1) % sides);
      indices.push(p, q, q + sides, p, q + sides, p + sides);
    }
  }
  // Duplicate the borders to preserve the crisp edge of each cap.
  for (const end of [0, profile.length - 1]) {
    const start = vertices.length / 3;
    const [y, , , x = 0, z = 0] = profile[end];
    vertices.push(x, y, z, ...vertices.slice(end * sides * 3, (end + 1) * sides * 3));
    for (let i = 0; i < sides; i++) {
      const p = start + 1 + i,
        q = start + 1 + ((i + 1) % sides);
      indices.push(start, end ? p : q, end ? q : p);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function finish(hex, roughness = 0.78, metalness = 0.03, glow = 0, dye = 0) {
  return { color: new T.Color(hex), roughness, metalness, glow, dye };
}

export function tailor(bones, compact, invalidate) {
  const positions = [],
    normals = [],
    indices = [],
    colors = [],
    surface = [],
    joints = [],
    flex = [],
    weights = [];
  const ids = Object.values(bones);
  // Clothes may be cut while the actor is already mid-jump. Always sew to
  // the original skeleton, never to the currently posed world matrices.
  const bindPositions = ids.map((bone) => new T.Vector3().setFromMatrixPosition(bone.matrixWorld));
  const offset = new T.Vector3();
  let id, faceStart, projection;
  function joint(bone) {
    id = ids.indexOf(bone);
    offset.copy(bindPositions[id]);
  }
  function add(paint, geo, center = origin, rotation = origin, ink = 0.004) {
    const q = rotation.isQuaternion
      ? rotation
      : new T.Quaternion().setFromEuler(new T.Euler(...rotation));
    geo.applyQuaternion(q);
    geo.translate(center[0] + offset.x, center[1] + offset.y, center[2] + offset.z);
    const { position, normal } = geo.attributes;
    const start = positions.length / 3;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colors.push(paint.color.r, paint.color.g, paint.color.b, paint.dye);
      surface.push(paint.roughness, paint.metalness, paint.glow, ink);
      joints.push(id, 0, 0, 0);
      weights.push(255, 0, 0, 0);
    }
    if (geo.index) {
      for (const i of geo.index.array) indices.push(start + i);
    } else {
      for (let i = 0; i < position.count; i++) indices.push(start + i);
    }
    geo.dispose();
  }
  function loft(paint, rings, power = 0.84, ink = 0.0045, sides = compact ? 8 : 12) {
    add(paint, sections(rings, sides, power), origin, origin, ink);
  }
  // UVs are authored before skinning so the exact same portrait turns with the head.
  function portrait(paint, rings, sculpt) {
    const geo = sections(rings, compact ? 36 : 60, 0.86);
    const position = geo.attributes.position;
    const p = new T.Vector3();
    faceStart = positions.length;
    projection = new T.Uint16BufferAttribute(position.count * 3, 3, true);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const [u, v, weight] = sculpt(p);
      projection.setXYZ(i, u, v, weight);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    geo.computeVertexNormals();
    add(paint, geo, origin, origin, 0.003);
  }
  function box(paint, at, size, rotation = origin, radius = 0, ink = 0.002) {
    const geo =
      radius && (!compact || radius > 0.017)
        ? new RoundedBoxGeometry(...size, 1, radius)
        : new T.BoxGeometry(...size);
    add(paint, geo, at, rotation, ink);
  }
  function oval(paint, at, radius, rotation = origin, ink = 0.003) {
    const geo = new T.SphereGeometry(1, compact ? 8 : 12, compact ? 6 : 8);
    add(paint, geo.scale(...radius), at, rotation, ink);
  }
  function rod(paint, from, to, radius, endRadius = radius, ink = 0.001, sides = compact ? 6 : 8) {
    const axis = new T.Vector3(...to).sub(new T.Vector3(...from));
    const center = new T.Vector3(...from).addScaledVector(axis, 0.5);
    const geo = new T.CylinderGeometry(endRadius, radius, axis.length(), sides);
    add(
      paint,
      geo,
      center.toArray(),
      new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
      ink
    );
  }
  function cord(paint, points, radius, ink = 0.001, taper = false) {
    const curve = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
    const n = points.length * (compact ? 2 : 3);
    const edges = compact ? 4 : 6;
    const geo = new T.TubeGeometry(curve, n, radius, edges);
    if (taper) {
      const p = new T.Vector3(),
        position = geo.attributes.position;
      for (let i = 0; i <= n; i++) {
        const center = curve.getPointAt(i / n);
        const falloff = 1 - Math.pow(Math.sin((Math.PI * i) / n), 0.54);
        for (let j = 0; j <= edges; j++) {
          const vertex = i * (edges + 1) + j;
          p.fromBufferAttribute(position, vertex).lerp(center, falloff * 0.99);
          position.setXYZ(vertex, p.x, p.y, p.z);
        }
      }
      geo.computeVertexNormals();
    }
    add(paint, geo, origin, origin, ink);
  }
  // Each row gives the two endpoints of a crease. Closed edges let a belt,
  // folded lapel or ribbon turn its back to the camera without disappearing.
  function panel(paint, rows, thickness = 0.008, ink = 0.0012, loose = false) {
    const vertices = [],
      faces = [];
    const [a, b] = rows;
    const reverse = (a[3] - a[0]) * (b[1] - a[1]) < (a[4] - a[1]) * (b[0] - a[0]);
    for (const [x, y, z, u, v, w] of rows) {
      const first = vertices.length / 3;
      vertices.push(x, y, z, u, v, w, u, v, w - thickness, x, y, z - thickness);
      if (!first) continue;
      for (let i = 0; i < 4; i++) {
        const p = first + i;
        const q = first + ((i + 1) % 4);
        faces.push(p - 4, q - 4, q, p - 4, q, p);
      }
    }
    const end = vertices.length / 3 - 4;
    faces.push(0, 3, 2, 0, 2, 1, end, end + 1, end + 2, end, end + 2, end + 3);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(reverse ? faces.reverse() : faces);
    geo.computeVertexNormals();
    if (loose) {
      const first = positions.length / 3;
      for (let i = 0; i < rows.length; i++) {
        const amount = Math.round(255 * (i / (rows.length - 1)) ** 1.45);
        for (let j = 0; j < 4; j++) flex[first + i * 4 + j] = amount;
      }
    }
    add(paint, geo, origin, origin, ink);
  }
  function bake() {
    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geo.setAttribute('pigment', new T.Float32BufferAttribute(colors, 4));
    geo.setAttribute('finish', new T.Float32BufferAttribute(surface, 4));
    geo.setAttribute('skinIndex', new T.Uint8BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4, true));
    const portraitUV = new Uint16Array(positions.length);
    if (projection) portraitUV.set(projection.array, faceStart);
    geo.setAttribute('portraitUV', new T.BufferAttribute(portraitUV, 3, true));
    flex.length = positions.length / 3;
    geo.setAttribute('flex', new T.Uint8BufferAttribute(flex, 1, true));
    projection = null;
    for (const list of [positions, normals, indices, colors, surface, joints, weights, flex])
      list.length = 0;
    return geo;
  }
  function finishRig(root, dress) {
    const body = bake();
    const wardrobe = new Map();
    function costume(index) {
      if (!wardrobe.has(index)) {
        dress(index);
        wardrobe.set(index, bake());
      }
      return wardrobe.get(index);
    }
    const avatar = { value: null };
    const hasPortrait = { value: false };
    let portraitTexture;
    let disposed = false;
    if (typeof document !== 'undefined') {
      const url = asset('face.webp');
      portraitTexture = new T.TextureLoader().load(
        url,
        (texture) => {
          if (disposed) return;
          texture.colorSpace = T.SRGBColorSpace;
          avatar.value = texture;
          hasPortrait.value = true;
          invalidate?.();
        },
        undefined,
        () => {
          portraitTexture?.dispose();
          portraitTexture = null;
        }
      );
    }
    const skeleton = new T.Skeleton(ids);
    const expression = new T.Vector4(0, 0, 0, 0);
    // Bend only the free ends. Identical displacement on the printed surface
    // and the expanded backfaces keeps the ink attached through the whole arc.
    const wind = new T.Vector4(0, 0, 0, 0);
    const breeze = 'attribute float flex; uniform vec4 wind;\n';
    const bend = 'transformed += flex * (wind.xyz + vec3(0., (1. - flex) * wind.w, 0.));';
    const primary = new T.Color(),
      secondary = new T.Color();
    const material = new T.MeshStandardMaterial({ roughness: 1, metalness: 1, flatShading: true });
    // Both skinned surfaces share this shader. The sign of pigment.w picks
    // an ink, with an independent glow coefficient for reflective piping.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.primary = { value: primary };
      shader.uniforms.secondary = { value: secondary };
      shader.uniforms.avatar = avatar;
      shader.uniforms.hasPortrait = hasPortrait;
      shader.uniforms.expression = { value: expression };
      shader.uniforms.wind = { value: wind };
      shader.vertexShader =
        breeze +
        `
        attribute vec4 finish;
        attribute vec4 pigment;
        attribute vec3 portraitUV;
        uniform vec3 primary, secondary;
        varying vec3 vPaint, vFinish, vPortrait, vFabric;
      ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        ${bend}
        vPaint = pigment.rgb + primary * max(pigment.w, 0.) + secondary * max(-pigment.w, 0.);
        vFinish = finish.xyz;
        vPortrait = portraitUV;
        vFabric = vec3(position.x + .69 * position.z, position.y, abs(pigment.w));
      `
        );
      shader.fragmentShader =
        'varying vec3 vPaint, vFinish, vPortrait, vFabric;\n' +
        expressionShader +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
            vec3 paint = vPaint;
            // Screen print follows the bind-space pattern pieces. Fade before
            // subpixel dots turn into noise when the chase camera pulls back.
            vec2 repeatUV = mat2(.87,-.5,.5,.87) * vFabric.xy * 39.;
            vec2 footprint = fwidth(repeatUV);
            float screen = 1. - smoothstep(.16,.41,max(footprint.x,footprint.y));
            float dots = 1. - smoothstep(.13,.31,length(fract(repeatUV)-.5));
            paint *= 1. - .22 * screen * dots * vFabric.z * smoothstep(.4,.65,vFinish.x);
            if(vPortrait.z > .001){
              vec4 portrait = portraitInk(vPortrait.xy);
              // Separate printed skin tones without changing the avatar landmarks.
              float luma=dot(portrait.rgb,vec3(.213,.715,.072));
              float ink=smoothstep(.025,.09,luma);
              vec3 tone=portrait.rgb*(.79+.075*floor(4.*luma)+.12*ink);
              paint=mix(paint,tone,vPortrait.z*portrait.a);
            }
            diffuseColor.rgb *= paint;
          `
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
          .replace(
            '#include <emissivemap_fragment>',
            'totalEmissiveRadiance += paint * (vFinish.z + .095);'
          );
    };
    const outline = new T.MeshBasicMaterial({
      color: 0x090719,
      side: T.BackSide,
      toneMapped: false,
    });
    outline.onBeforeCompile = (shader) => {
      shader.uniforms.wind = { value: wind };
      shader.vertexShader =
        breeze +
        'attribute vec4 finish;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          'vec3 transformed = position + normal * finish.w;' + bend
        );
    };
    function attach(name, geo, finish) {
      const mesh = new T.SkinnedMesh(geo, finish);
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = finish === material;
      // A cached first-frame bound can clip a later crouch or raised arm.
      // Cover the full rig's reach and pick only the actual painted surface.
      mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.65);
      if (finish === outline) mesh.raycast = () => {};
      root.add(mesh);
      mesh.bind(skeleton, new T.Matrix4());
      return mesh;
    }
    attach('Runner', body, material);
    attach('Ink', body, outline);
    const garment = attach('Outfit', costume(0), material);
    const edge = attach('Outfit ink', garment.geometry, outline);
    function setRole(role) {
      const index = role.id;
      if (disposed) return;
      garment.geometry = edge.geometry = costume(index);
      primary.set(role.primary);
      secondary.set(role.secondary);
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      portraitTexture?.dispose();
      portraitTexture = avatar.value = null;
      skeleton.dispose();
      body.dispose();
      for (const geo of wardrobe.values()) geo.dispose();
      wardrobe.clear();
      material.dispose();
      outline.dispose();
    }
    return { root, bones, setRole, wind, expression, dispose };
  }
  return { joint, loft, oval, box, rod, cord, panel, portrait, finishRig };
}
