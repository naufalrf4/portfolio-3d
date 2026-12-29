import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three';
import { createRoom } from '../../src/game/environment/room.js';
import { createPrintPass } from '../../src/game/render/print-pass.js';
import { paths } from '../../src/shared/paths.js';
import { pilots } from '../../src/shared/pilots.js';

function studio(t, compact) {
  const previous = { document: globalThis.document, Image: globalThis.Image };
  const ctx = new Proxy(
    { createRadialGradient: () => ({ addColorStop() {} }) },
    { get: (obj, key) => obj[key] ?? (() => {}) }
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.Image = class {
    removeAttribute() {}
  };
  t.after(() => {
    for (const [name, value] of Object.entries(previous))
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
  });
  const room = createRoom({ compact, invalidate() {} });
  const releases = new Map();
  function track({ geometry, material }) {
    for (const resource of [geometry, material, material?.map]) {
      if (!resource || releases.has(resource)) continue;
      releases.set(resource, 0);
      resource.addEventListener('dispose', () =>
        releases.set(resource, releases.get(resource) + 1)
      );
    }
  }
  room.root.getObjectByName('Studio exterior').traverse(track);
  room.root.traverse((node) => {
    if (node.name === 'Sliding panel') track(node);
  });
  t.after(() => {
    room.dispose();
    for (const count of releases.values()) assert.equal(count, 1);
  });
  return room;
}

for (const compact of [true, false]) {
  test(`${compact ? 'compact' : 'full'} studio swaps a single set, preserving terminals and the open crossing`, (t) => {
    const room = studio(t, compact);
    const material = room.root.getObjectByName('Sliding panel').material;
    const openings = new Set(),
      facades = new Set();
    const { width } = paths.find((edge) => edge.from === 0);
    const atDoor = new Raycaster(new Vector3(), new Vector3(0, 0, -1), 0, 2);
    const position = room.terminal.position.clone();
    const obstacles = structuredClone(room.obstacles);
    let releases = new Map();
    for (const role of pilots) {
      room.setRole(role);
      for (const count of releases.values()) assert.equal(count, 1, 'previous set released once');
      releases = new Map();
      const pieces = [];
      room.root.traverse((node) => {
        if (node.material === material) pieces.push(node);
      });
      const doors = pieces.filter((mesh) => mesh.name === 'Sliding panel');
      assert.equal(doors.length, 2);
      assert.equal(doors[0].geometry, doors[1].geometry);
      assert.ok(pieces.length >= 3 && pieces.length <= 4);
      const triangles = pieces.reduce((count, item) => count + item.geometry.index.count / 3, 0);
      assert.ok(triangles <= (compact ? 2500 : 3200), role.name + ' ' + triangles);
      openings.add(triangles);
      const facade = room.root.getObjectByName('Studio exterior');
      facade.geometry.computeBoundingBox();
      facades.add(facade.geometry.boundingBox.max.y);
      for (const piece of [...pieces, facade]) {
        const geo = piece.geometry;
        if (releases.has(geo)) continue;
        releases.set(geo, 0);
        const watched = releases;
        geo.addEventListener('dispose', () => watched.set(geo, watched.get(geo) + 1));
      }
      room.setRole(role);
      assert.equal(room.root.getObjectByName('Sliding panel'), doors[0]);
      assert.ok([...releases.values()].every((count) => count === 0));
      room.updateVisibility(new Vector3(0, 2, 3), new Vector3());
      room.update(1, 0, 0, true, 1 / 60, true);
      room.root.updateMatrixWorld(true);
      for (const x of [-width / 2, 0, width / 2]) {
        for (const y of [0.04, 0.86, 1.4, 2.22, 2.5]) {
          atDoor.ray.origin.set(x, y, -3.36);
          assert.equal(
            atDoor.intersectObjects(pieces).length,
            0,
            role.name + ' at ' + x + ', ' + y
          );
        }
      }
      assert.deepEqual(room.terminal.position, position);
      assert.deepEqual(room.obstacles, obstacles);
      assert.ok(room.notes.position.equals(room.noteCenter));
      // Both destinations on the board must stay visible as a leaf slides
      // beneath it. Check the center and the pinned edge of each paper.
      for (const eye of [new Vector3(0, 1.6, 0), new Vector3(3.1, 2.1, -9)]) {
        for (const x of [-0.604, 0, 0.604]) {
          for (const y of [-0.274, -0.11, 0.274, 0.44]) {
            const direction = room.noteCenter
              .clone()
              .add(new Vector3(x, y, 0))
              .sub(eye)
              .normalize();
            const ray = new Raycaster(eye, direction);
            const [note] = ray.intersectObject(room.notes);
            const [cover] = ray.intersectObjects(pieces);
            assert.ok(
              note && (!cover || note.distance < cover.distance),
              role.name + ' note ' + x + ', ' + y
            );
          }
        }
      }
    }
    assert.equal(openings.size, pilots.length);
    assert.equal(facades.size, pilots.length);
  });
  test(`${compact ? 'compact' : 'full'} studio stays visible from the skyways and cuts away on return`, (t) => {
    const room = studio(t, compact);
    const facade = room.root.getObjectByName('Studio exterior');
    const interior = room.root.getObjectByName('Studio interior');
    const view = (eye, pilot) => {
      const mirror = room.updateVisibility(new Vector3(...eye), new Vector3(...pilot));
      room.update(1, 0, 0, true, 1 / 60, true);
      return [facade.visible, interior.visible, mirror];
    };
    const inside = [false, true, true];
    const distant = [true, false, false];
    assert.deepEqual(view([0, 1.7, 5.3], [0, 0, 0]), inside);
    assert.deepEqual(view([0, 2, -8], [0, 0, -4.6]), inside);
    assert.deepEqual(view([4.7, 2.2, -16], [3, 0, -12]), [true, true, false]);
    for (const pilot of pilots) {
      room.setRole(pilot);
      assert.equal(facade.material.uniforms.universe.value, pilot.id);
    }
    assert.deepEqual(view([0, 10, 0], [0, 6, 0]), distant);
    assert.deepEqual(view([0, 2, 16], [0, 0, 11.5]), distant);
    assert.deepEqual(view([16, 2, 0], [12, 0, 0]), distant);
    let meshes = 0;
    room.root.traverseVisible((node) => {
      if (node.isMesh) meshes++;
    });
    assert.ok(meshes > 0 && meshes <= 2);
    assert.deepEqual(view([0, 2, 4.7], [0, 0, 0]), inside);
  });
}

test('the doorway stays out of the camera while the pilot lifts off from the first bridge', (t) => {
  const room = studio(t, true);
  room.root.updateMatrixWorld(true);
  // The lower crossbar first covers the goggles, then the lintel covers the torso.
  for (const [cameraHeight, lift, focus] of [
    [2.93, 1.35, 1.75],
    [5, 2.6, 1],
  ]) {
    const eye = new Vector3(0, cameraHeight, -1);
    const pilot = new Vector3(0, lift, -6.19);
    const target = pilot.clone().add(new Vector3(0, focus, 0));
    room.updateVisibility(eye, pilot);
    const ray = new Raycaster(eye, target.clone().sub(eye).normalize(), 0, eye.distanceTo(target));
    const blocking = [];
    room.root.traverseVisible((node) => {
      if (node.isMesh) ray.intersectObject(node, false, blocking);
    });
    assert.equal(blocking.length, 0);
  }
});

test('the studio facade leaves the full width of the entrance bridge clear', (t) => {
  const room = studio(t, true);
  const facade = room.root.getObjectByName('Studio exterior');
  room.root.updateMatrixWorld(true);
  const { x1, z1, z2, width } = paths.find((edge) => edge.from === 0);
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, 1), 0, z1 - z2);
  for (const x of [x1 - width / 2, x1, x1 + width / 2]) {
    for (const y of [0.04, 1.25, 2.2, 3.6]) {
      ray.ray.origin.set(x, y, z2);
      assert.equal(ray.intersectObject(facade).length, 0);
    }
  }
  ray.ray.origin.set(1.52, 1.25, z2);
  assert.ok(ray.intersectObject(facade).length > 0);
});

test('the print pass integrates studio light shafts only near the studio at full quality', (t) => {
  const view = new PerspectiveCamera();
  const scene = new Scene();
  let shafts;
  const pass = createPrintPass(
    {
      setRenderTarget() {},
      render(layer) {
        if (layer !== scene) shafts = layer.children[0].material.uniforms.shafts.value;
      },
    },
    { hdr: false, compact: false }
  );
  t.after(() => pass.dispose());
  const draw = (x, y, z) => {
    view.position.set(x, y, z);
    pass.draw(scene, view, 0, 0);
    return shafts;
  };
  pass.resize(1024, 768, 'full');
  assert.equal(draw(0, 2, 3), true);
  assert.equal(draw(3, 2, -12), false);
  assert.equal(draw(12, 2, 0), false);
  assert.equal(draw(0, 7, 0), false);
  assert.equal(draw(0, 2, 3), true);
  pass.resize(1024, 768, 'balanced');
  assert.equal(draw(0, 2, 3), false);
});
