import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { createStations, nearestStation } from '../../src/game/environment/stations.js';

function scene(t) {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
  const stations = createStations();
  if (previous) globalThis.document = previous;
  else delete globalThis.document;
  t.after(() => stations.dispose());
  const state = { travelling: true, area: 0, x: 0, y: 0, z: 0 };
  const view = new PerspectiveCamera();
  function draw(aspect, yaw = 0) {
    const portrait = aspect < 0.97;
    const pitch = Math.PI / (state.cyber ? 12 : 20);
    const entry = state.cyber && portrait && yaw === 0;
    const follow = entry
      ? Math.min(11.5, Math.max(4.95, 5.4 / aspect - 2))
      : portrait
        ? 4.95
        : 4.25;
    const shoulder = portrait ? (state.cyber ? 0 : 0.12) : 0.71;
    const target = new Vector3(
      state.x + shoulder * Math.cos(yaw),
      state.cyber ? 1.42 : 1.09,
      state.z - shoulder * Math.sin(yaw)
    );
    view.aspect = aspect;
    view.fov = portrait ? 64 : 53;
    view.updateProjectionMatrix();
    view.position.set(
      target.x + follow * Math.cos(pitch) * Math.sin(yaw),
      target.y + follow * Math.sin(pitch),
      target.z + follow * Math.cos(pitch) * Math.cos(yaw)
    );
    view.lookAt(target);
    view.updateMatrixWorld();
    stations.update(state, view, nearestStation(state), 0, true);
    stations.root.updateMatrixWorld();
  }
  const group = (path) => stations.root.children.find((o) => o.userData.station.path === path);
  return { stations, state, view, draw, group };
}

test('strafing past Field notes never covers the camera or leaves an invisible tap target', (t) => {
  const { stations, state, view, draw, group } = scene(t);
  const notes = group('/overview');
  const sign = notes.children.find((o) => o.isSprite);
  const icon = notes.children.find((o) => o.isGroup);
  const ray = new Raycaster();
  state.x = 2.43;
  for (const aspect of [1440 / 900, 844 / 390]) {
    state.z = -1.85;
    draw(aspect);
    assert.ok(!notes.visible || (!sign.visible && !icon.visible));
    ray.setFromCamera(sign.getWorldPosition(new Vector3()).project(view), view);
    assert.ok(!stations.pick(ray), 'a hidden station must not intercept taps');
    state.z = 3.2;
    draw(aspect);
    assert.ok(notes.visible && sign.visible && icon.visible);
    ray.setFromCamera(sign.getWorldPosition(new Vector3()).project(view), view);
    assert.equal(stations.pick(ray)?.path, '/overview');
  }
});

test('standing on a studio marker keeps its action while the icon clears the pilot', (t) => {
  const { stations, state, view, draw, group } = scene(t);
  const notes = group('/overview');
  const icon = notes.children.find((o) => o.isGroup);
  const ray = new Raycaster();
  state.x = notes.position.x;
  state.z = notes.position.z;
  draw(1.6);
  assert.equal(nearestStation(state)?.path, '/overview');
  assert.ok(notes.visible && !icon.visible);
  ray.setFromCamera(icon.getWorldPosition(new Vector3()).project(view), view);
  assert.ok(!stations.pick(ray), 'a folded icon cannot steal input from the scene');
});

test('all three computer placards remain legible and tappable at portrait entry', (t) => {
  const { stations, state, view, draw } = scene(t);
  state.cyber = true;
  for (const aspect of [390 / 844, 0.45, 0.5, 0.75]) {
    draw(aspect);
    const hits = [];
    stations.root.traverseVisible((node) => {
      if (!node.isSprite) return;
      assert.ok(node.material.opacity > 0.95);
      const ray = new Raycaster();
      ray.setFromCamera(node.getWorldPosition(new Vector3()).project(view), view);
      hits.push(stations.pick(ray)?.path);
    });
    assert.deepEqual(hits.sort(), ['/chat', '/playground', '/publications']);
  }
});

test('studio and computer labels stay within the viewport throughout an orbit', (t) => {
  const { stations, state, view, draw } = scene(t);
  const inspected = new Set();
  for (state.cyber of [false, true]) {
    for (const aspect of [1.6, 0.75, 390 / 844, 0.45, 844 / 390, 0.5]) {
      for (let step = 0; step < 36; step++) {
        draw(aspect, (step * Math.PI) / 18);
        stations.root.traverseVisible((node) => {
          if (!node.isSprite) return;
          const center = node.getWorldPosition(new Vector3()).applyMatrix4(view.matrixWorldInverse);
          const width = (node.scale.x * view.projectionMatrix.elements[0]) / (-2 * center.z);
          const height = (width * aspect) / 4;
          center.applyMatrix4(view.projectionMatrix);
          assert.ok(width > 0 && width <= 0.45 && height <= 0.11);
          assert.ok(Math.abs(center.x) + width <= 1 && Math.abs(center.y) + height <= 1);
          inspected.add(node.parent.userData.station);
        });
      }
    }
  }
  assert.equal(inspected.size, stations.root.children.length);
});
