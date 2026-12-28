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
  room.root.getObjectByName('Studio exterior').traverse(({ geometry, material }) => {
    for (const resource of [geometry, material, material?.map]) {
      if (!resource || releases.has(resource)) continue;
      releases.set(resource, 0);
      resource.addEventListener('dispose', () =>
        releases.set(resource, releases.get(resource) + 1)
      );
    }
  });
  t.after(() => {
    room.dispose();
    for (const count of releases.values()) assert.equal(count, 1);
  });
  return room;
}

for (const compact of [true, false]) {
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
