import * as T from 'three';
import { clamp } from '../controls/movement.js';

// The projection and the split silhouettes borrow the rig's geometry and
// skeleton. Only the tiny effect materials are owned by this module.
function silhouette(actor, material) {
  const group = new T.Group();
  const meshes = ['Runner', 'Outfit'].map((name) => {
    const source = actor.root.getObjectByName(name);
    const mesh = new T.SkinnedMesh(source.geometry, material);
    mesh.bind(source.skeleton, new T.Matrix4());
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
    return { source, mesh };
  });
  return {
    group,
    sync() {
      for (const { source, mesh } of meshes) mesh.geometry = source.geometry;
    },
  };
}

function planeShadow(actor, platforms) {
  const solar = { value: new T.Vector2(0.5, -0.67) };
  const clip = { value: new T.Vector4() };
  const mat = new T.MeshBasicMaterial({
    color: 0x0b0618,
    transparent: true,
    opacity: 0.38,
    side: T.DoubleSide,
    depthFunc: T.LessDepth,
    forceSinglePass: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.sunDirection = solar;
    shader.uniforms.deck = clip;
    shader.vertexShader =
      'uniform vec2 sunDirection; varying vec2 ground;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `ground=transformed.xz+sunDirection*transformed.y;
       transformed=vec3(ground.x,.02,ground.y);
       #include <project_vertex>`
      );
    shader.fragmentShader =
      'uniform vec4 deck; varying vec2 ground;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        'if(ground.x<deck.x||ground.x>deck.y||ground.y<deck.z||ground.y>deck.w)discard;'
      );
  };
  const shadow = silhouette(actor, mat);
  return {
    root: shadow.group,
    update(state, pilot) {
      shadow.group.visible =
        actor.root.visible &&
        !state.flight &&
        !state.falling &&
        !state.leap?.overGap &&
        !state.cyber &&
        state.y < 2.8;
      if (!shadow.group.visible) return;
      shadow.sync();
      const roof = state.leap?.above ?? state.area;
      if (roof) clip.value.fromArray(platforms[roof - 1]);
      else clip.value.set(-5.5, 5.5, -4.8, 4.2);
      if (pilot >= 4 && state.area)
        solar.value.set(pilot === 5 ? 0.48 : 0.175, pilot === 5 ? 1.53 : 1.25);
      else solar.value.set(0.5, -0.67);
      mat.opacity = clamp(0.37 - state.y * 0.12, 0, 0.37);
    },
    dispose() {
      mat.dispose();
    },
  };
}
export function createPowers(actor, platforms) {
  const root = new T.Group();
  const shadow = planeShadow(actor, platforms);
  root.add(shadow.root);
  const copies = [];
  function echo(index, color) {
    const offset = { value: new T.Vector3() };
    const ink = new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    ink.onBeforeCompile = (shader) => {
      shader.uniforms.phaseOffset = offset;
      shader.vertexShader =
        'uniform vec3 phaseOffset;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          'transformed+=phaseOffset;\n#include <project_vertex>'
        );
    };
    const ghost = silhouette(actor, ink);
    root.add(ghost.group);
    copies[index] = { ink, ghost, offset };
  }
  const wingMaterial = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    transparent: true,
    opacity: 0.87,
    depthWrite: false,
  });
  const wingGeometry = new T.BufferGeometry();
  const positions = [],
    colors = [];
  for (const side of [-1, 1]) {
    const feather = [
      [0.18, 0, 0],
      [2.1, 0.56, -0.61],
      [1.08, 0.11, -0.56],
      [1.65, 0.07, -1.08],
      [0.81, -0.12, -0.83],
      [1.04, -0.25, -1.24],
      [0.11, -0.29, -0.33],
    ];
    for (let i = 1; i < 6; i++)
      for (const j of [0, i, i + 1]) {
        const [x, y, z] = feather[j];
        positions.push(x * side, y, z);
        const paint = new T.Color([0, 0xff4b88, 0xffcc32, 0x9a51ff, 0x42f2fb, 0xff4b96][i]);
        colors.push(...paint.multiplyScalar(j === 0 ? 0.33 : j === i ? 1.85 : 0.79).toArray());
      }
  }
  wingGeometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  wingGeometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const wings = new T.Mesh(wingGeometry, wingMaterial);
  root.add(wings);
  const accent = new T.MeshBasicMaterial({
    color: 0x68f8ff,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const trail = new T.InstancedMesh(new T.OctahedronGeometry(1), accent, 38);
  trail.frustumCulled = false;
  const scan = new T.Mesh(
    new T.RingGeometry(0.93, 1, 72),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  );
  scan.rotation.x = -Math.PI / 2;
  const jet = new T.Group();
  const cone = new T.ConeGeometry(0.09, 1, 8);
  for (const side of [-1, 1]) {
    const flame = new T.Mesh(cone, accent);
    flame.position.set(0.16 * side, -0.36, -0.09);
    flame.rotation.z = Math.PI;
    jet.add(flame);
  }
  root.add(scan, trail, jet);
  const pen = new T.Object3D();
  let pilot = 0;
  function update(state, time, reduced) {
    const { x, y, z, heading, flight, power, leap } = state;
    shadow.update(state, pilot);
    const riding = flight && flight.via !== 'gate';
    const jumping = leap && power <= 0;
    const mode = riding ? flight.pilot : jumping ? leap.pilot : state.powerPilot;
    const phase = riding ? flight.t : jumping ? leap.t : power;
    const intensity = reduced ? 0 : Math.sin(Math.PI * phase) * (jumping ? 0.52 : 1);
    const casting = intensity > 0.01;
    const gliding = casting && mode === 5;
    const flying = !!(riding || jumping);
    wings.visible = gliding && flying;
    if (wings.visible) {
      wings.position.set(x, 1.46 + y, z);
      wings.rotation.set(-0.15, heading, 0.12 * Math.sin(time * 3.4), 'YXZ');
      wings.scale.setScalar(Math.min(1, intensity * 2.65) * (jumping ? 0.69 : 1));
    }
    if (gliding && !flying && !copies.length) {
      echo(0, 0xff498d);
      echo(1, 0xffdf4c);
    }
    copies.forEach(({ ink, offset, ghost }, i) => {
      ghost.group.visible = gliding && !flying;
      if (!ghost.group.visible) return;
      ghost.sync();
      const gap = (i ? 1 : -1) * (0.32 + 0.71 * intensity);
      offset.value.set(gap * Math.cos(heading), 0.095 * intensity, -gap * Math.sin(heading));
      ink.opacity = intensity * 0.52;
    });
    const scanRadius = jumping ? 0.36 + 0.66 * leap.t : 0.35 + (1 - power) * 5.5;
    scan.visible = casting && mode === 0;
    if (scan.visible) {
      scan.position.set(x, 0.043 + y, z);
      scan.scale.setScalar(scanRadius);
      scan.material.opacity = 0.88 * intensity;
    }
    jet.visible = casting && mode === 2;
    if (jet.visible) {
      jet.position.set(x, y + 0.17, z);
      jet.rotation.y = heading;
      jet.scale.y = (1.21 + 0.28 * Math.sin(time * 26)) * intensity;
    }
    trail.visible = casting && (!riding || ![1, 3].includes(mode));
    if (!trail.visible) return;
    accent.opacity = 0.88 * intensity;
    trail.position.set(x, y, z);
    trail.rotation.y = heading;
    for (let i = 0; i < trail.count; i++) {
      const f = (i * 0.618 + time * (mode === 4 ? 0.51 : 1.97)) % 1;
      const side = i % 2 ? 1 : -1;
      const a = i * 2.4 + time * 1.74;
      const r = 0.39 + 0.33 * Math.sin(i * 7.1);
      if (mode === 4) {
        const radius = 0.56 + 0.53 * f + r;
        pen.position.set(Math.cos(a) * radius, 2.9 * f - 0.27, Math.sin(a) * radius);
        pen.scale.set(0.034, 0.14, 0.052);
        pen.rotation.set(f, a, a * 0.6);
      } else if (mode === 2) {
        pen.position.set(
          0.16 * side + f * 0.52 * Math.cos(a),
          0.21 - f * (0.66 + Math.min(y, 1.85)),
          0.47 * f * Math.sin(a) - 0.13
        );
        pen.scale.set(0.013, 0.16 * (1 - f), 0.013);
        pen.rotation.set(0.22 * Math.cos(a), 0, 0.14 * side);
      } else if (mode === 0) {
        const radius = scanRadius;
        pen.position.set(radius * Math.cos(a), 0.38 + 0.28 * Math.cos(a * 3), radius * Math.sin(a));
        pen.scale.set(0.028, 0.38, 0.03);
        pen.rotation.set(0, 0, 0);
      } else if (mode === 3 && jumping) {
        pen.position.set(side * (0.38 + 0.56 * f), 0.64 + 0.28 * side - 0.19 * f, -0.14 - 2.3 * f);
        pen.rotation.set(-0.08, -side * 0.23, 0);
        pen.scale.set(0.017, 0.024, 0.41 * (1 - f));
      } else {
        pen.position.set(
          (mode === 5 && flying ? 1.1 : 0.43) * side + r * Math.cos(a),
          0.91 + 0.79 * Math.sin(a),
          -0.2 - f * 2.8
        );
        pen.rotation.set(0, 0, 0);
        pen.scale.set(0.025, 0.018, (1 - f) * 0.72);
      }
      pen.updateMatrix();
      trail.setMatrixAt(i, pen.matrix);
    }
    trail.instanceMatrix.needsUpdate = true;
  }
  return {
    root,
    update,
    setRole(role) {
      const index = role.id;
      pilot = index;
      accent.color.set(index === 2 ? '#ff671c' : role.secondary).multiplyScalar(2.1);
      scan.material.color.set(role.secondary).multiplyScalar(1.6);
    },
    dispose() {
      shadow.dispose();
      for (const { ink } of copies) ink.dispose();
      for (const obj of [trail, scan, wings]) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
      cone.dispose();
      trail.dispose();
    },
  };
}
