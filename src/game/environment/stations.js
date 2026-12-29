import * as T from 'three';
import { catalog } from '../../shared/catalog.js';

// A station is a real position, visible on the deck that owns it. The larger
// interaction radius lets the player read a sign before stepping on its base.
const locations = [
  [0, '/chat', -2.22, 0.35],
  [0, '/overview', 2.9, 1.66],
  [-1, '/publications', -2.15, -2.18],
  [-1, '/chat', 2.18, -2.23],
  [-1, '/playground', 0, -4.18],
].map(([area, path, x, z]) => ({
  area,
  path,
  x,
  z,
  name: path === '/playground' ? 'Play' : catalog.get(path).label,
}));

export function nearestStation(state) {
  if (!state.travelling || state.flight) return null;
  let best = null,
    limit = 1.68;
  for (const station of locations) {
    if (station.area !== (state.cyber ? -1 : state.area)) continue;
    const distance = Math.hypot(state.x - station.x, state.z - station.z);
    if (distance < limit) {
      limit = distance;
      best = station;
    }
  }
  return best;
}

// Approach from the player's side of the sign. A reader opened in the city
// should never teleport the visitor to the default deep-link camera.
export function stationShot(station, state) {
  const { x, z, name } = station;
  const yaw = Math.atan2(state.x - x, state.z - z);
  return {
    place: name,
    stay: true,
    eye: [x + Math.sin(yaw) * 3, 1.73, z + Math.cos(yaw) * 3],
    look: [x, 1.24, z],
  };
}
function placard(name) {
  const image = document.createElement('canvas');
  image.width = 512;
  image.height = 128;
  const ctx = image.getContext('2d');
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  function paint(accent) {
    ctx.clearRect(0, 0, 512, 128);
    ctx.save();
    ctx.transform(1, 0, -0.12, 1, 15, 0);
    ctx.fillStyle = '#090718';
    ctx.fillRect(0, 0, 497, 108);
    ctx.fillStyle = accent;
    ctx.fillRect(5, 4, 485, 98);
    ctx.fillStyle = '#120b24';
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 62px sans-serif';
    ctx.fillText(name.toUpperCase(), 248, 75, 450);
    ctx.restore();
    texture.needsUpdate = true;
  }
  return { texture, paint };
}
export function createStations() {
  const root = new T.Group();
  const shape = new T.BoxGeometry(1, 1, 1);
  const band = new T.RingGeometry(0.42, 0.459, 8);
  const halo = new T.MeshBasicMaterial({ color: 0x6efff6, side: T.DoubleSide });
  const primary = new T.MeshStandardMaterial({
    color: 0xff493e,
    metalness: 0.36,
    roughness: 0.48,
    emissiveIntensity: 0.42,
  });
  const ink = new T.MeshStandardMaterial({ color: 0x170f32, metalness: 0.32, roughness: 0.41 });
  const paper = new T.MeshStandardMaterial({ color: 0xffefde, emissive: 0x403228 });
  const labels = new Map();
  function block(parent, material, size, offset, tilt = 0) {
    const mesh = new T.Mesh(shape, material);
    mesh.scale.set(...size);
    mesh.position.set(...offset);
    mesh.rotation.z = tilt;
    parent.add(mesh);
    return mesh;
  }
  const anchor = new T.Vector3();
  const pilot = new T.Vector3();
  const all = locations.map((station) => {
    const { name, path, x, z } = station;
    const group = new T.Group();
    group.position.set(x, 0, z);
    root.add(group);
    const ring = new T.Mesh(band, halo);
    ring.position.y = 0.024;
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);
    const hologram = new T.Group();
    group.add(hologram);
    const book = path === '/overview' || path === '/publications';
    if (book) {
      for (const side of [-1, 1]) {
        block(hologram, primary, [0.39, 0.55, 0.09], [0.19 * side, 0, 0], -0.055 * side);
        block(hologram, paper, [0.34, 0.49, 0.08], [0.18 * side, 0, 0.066], -0.055 * side);
        for (let i = 0; i < 3; i++)
          block(
            hologram,
            ink,
            [i === 2 ? 0.13 : 0.21, 0.016, 0.016],
            [0.18 * side, 0.09 - 0.08 * i, 0.115],
            -0.055 * side
          );
      }
      block(hologram, halo, [0.058, 0.52, 0.066], [0.245, 0.035, 0.154], -0.55);
    } else {
      block(hologram, ink, [0.75, 0.55, 0.15], [0, 0, 0]);
      block(hologram, primary, [0.68, 0.46, 0.045], [0, 0, 0.09]);
      if (path === '/chat') {
        for (let i = -1; i <= 1; i++)
          block(hologram, paper, [0.076, 0.076, 0.04], [i * 0.163, 0.025, 0.12]);
        block(hologram, primary, [0.15, 0.18, 0.07], [-0.16, -0.235, 0.08], -0.55);
      } else {
        block(hologram, paper, [0.42, 0.038, 0.042], [0, 0.09, 0.13]);
        block(hologram, paper, [0.29, 0.038, 0.042], [-0.065, -0.015, 0.13]);
        block(hologram, paper, [0.3, 0.038, 0.042], [-0.06, -0.12, 0.13]);
        block(hologram, halo, [0.095, 0.31, 0.042], [0.215, -0.155, 0.13], -0.25);
      }
    }
    if (!labels.has(path)) {
      const label = placard(name);
      label.material = new T.SpriteMaterial({
        map: label.texture,
        transparent: true,
        toneMapped: false,
        depthWrite: false,
      });
      labels.set(path, label);
    }
    const sign = new T.Sprite(labels.get(path).material);
    sign.scale.set(1.98, 0.495, 1);
    group.add(sign);
    group.userData.station = station;
    return { station, group, ring, hologram, sign };
  });
  return {
    root,
    setRole(role) {
      const color = role.secondary;
      halo.color.set(color).multiplyScalar(1.9);
      primary.color.set(role.primary);
      primary.emissive.copy(primary.color);
      for (const label of labels.values()) label.paint(color);
    },
    update(state, view, near, t, active) {
      const area = state.cyber ? -1 : state.area;
      root.visible = active && state.travelling && !state.flight && area <= 0;
      if (!root.visible) return;
      view.updateMatrixWorld();
      const projection = view.projectionMatrix;
      const fx = projection.elements[0];
      const fy = projection.elements[5];
      pilot.set(state.x, state.y + 1, state.z).applyMatrix4(view.matrixWorldInverse);
      for (const { station, group, ring, hologram, sign } of all) {
        group.visible =
          station.area === area && Math.hypot(state.x - station.x, state.z - station.z) < 8.5;
        if (!group.visible) continue;
        const chosen = station === near;
        const rise = chosen ? 0.24 : 0;
        sign.position.y =
          (state.cyber ? (station.path === '/playground' ? 2.52 : 2.06) : 1.75) + rise;
        anchor.copy(group.position).add(sign.position).applyMatrix4(view.matrixWorldInverse);
        const depth = -anchor.z;
        if (depth <= 1.25 || pilot.z >= 0) {
          group.visible = false;
          continue;
        }
        // A foreground hologram folds away as it crosses the pilot's silhouette.
        // Measure their separation on the same plane, even with a shoulder camera.
        const ratio = depth / -pilot.z;
        const gap = Math.abs(anchor.x - pilot.x * ratio) - 0.36 * ratio;
        const behind = depth + pilot.z;
        const approach = T.MathUtils.smoothstep(depth, 1.25, 2.65);
        const clearance = T.MathUtils.smoothstep(Math.max(gap, behind), 0, 0.55);
        const scale = Math.min(chosen ? 1.16 : 0.86, (depth * 0.52) / fx) * approach * clearance;
        hologram.visible = scale > 0.04;
        hologram.scale.setScalar(scale);
        hologram.position.y = 0.92 + 0.052 * Math.sin(2 * t + station.x) + rise;
        hologram.rotation.set(
          -0.13,
          Math.atan2(view.position.x - station.x, view.position.z - station.z) +
            0.14 * Math.sin(t * 2),
          -0.06
        );
        // A 4:1 placard may use at most 43% of the width and 10% of the height.
        anchor.applyMatrix4(projection);
        const limit = state.cyber && view.aspect < 0.97 && station.x !== 0 ? 1.8 : 2.42;
        const width = Math.min(limit, depth * 0.36, (depth * 0.86) / fx, (depth * 0.8) / fy);
        const room =
          2 *
          depth *
          Math.min((0.97 - Math.abs(anchor.x)) / fx, ((0.97 - Math.abs(anchor.y)) * 4) / fy);
        const edge = T.MathUtils.smoothstep(room / width, 0.72, 1);
        const reveal = T.MathUtils.smoothstep(Math.max(gap - width / 2, behind + 0.35), -0.22, 0);
        sign.material.opacity = approach * edge * reveal;
        sign.visible = sign.material.opacity > 0.04;
        if (sign.visible) {
          const fit = Math.min(width, room);
          sign.scale.set(fit, fit / 4, 1);
        }
        ring.scale.setScalar(chosen ? 1.35 : 0.94);
        ring.rotation.z = t * 0.51;
      }
    },
    pick(ray) {
      if (!root.visible) return null;
      // Three's recursive raycaster also visits invisible children.
      const targets = [];
      root.traverseVisible((node) => {
        if (node.isMesh || node.isSprite) targets.push(node);
      });
      const [hit] = ray.intersectObjects(targets, false);
      let mesh = hit?.object;
      while (mesh && !mesh.userData.station) mesh = mesh.parent;
      return mesh?.userData.station;
    },
    dispose() {
      for (const m of [shape, band, halo, primary, paper, ink]) m.dispose();
      for (const label of labels.values()) {
        label.material.dispose();
        label.texture.dispose();
      }
    },
  };
}
