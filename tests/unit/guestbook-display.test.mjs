import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { createDisplays } from '../../src/game/environment/displays.js';
import { platforms } from '../../src/game/environment/district.js';
import { pilots } from '../../src/shared/pilots.js';

function setup(t, compact = false) {
  const previous = { document: globalThis.document, Image: globalThis.Image };
  const texts = [],
    images = [];
  const ctx = new Proxy(
    {
      measureText: (text) => ({ width: text.length * 16 }),
      fillText: (text) => texts.push(text),
    },
    { get: (obj, key) => obj[key] ?? (() => {}) }
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.Image = class {
    constructor() {
      images.push(this);
    }
    removeAttribute(key) {
      delete this[key];
    }
  };
  const count = {},
    rotate = {};
  const controls = { querySelector: (s) => (s === 'small' ? count : rotate) };
  const displays = createDisplays({ compact, invalidate() {}, controls });
  t.after(() => {
    displays.dispose();
    for (const [name, value] of Object.entries(previous))
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
  });
  const camera = new T.PerspectiveCamera(53, compact ? 0.46 : 1.6);
  camera.position.set(-8.8, 2.2, -37.7);
  displays.setRole(pilots[0]);
  const tick = (area = 5, reduced = true, z = -42) =>
    displays.update({ area, z }, 2, 0.09, reduced, true, camera);
  return { displays, tick, texts, images, controls, count, camera };
}

const rows = Array.from({ length: 25 }, (_, i) => ({
  title: 'Note ' + i,
  author: 'Pilot ' + i,
  avatar: 'https://lh3.googleusercontent.com/a/fixture' + i,
}));

test('the in-world guestbook spans the island and cycles public notes on one GPU surface', (t) => {
  const { displays, tick, texts, images, count } = setup(t);
  const wall = () => displays.root.getObjectByName('Guestbook projection');
  assert.equal(wall(), undefined);
  displays.setFeed(5, rows);
  tick();
  const [left, right] = platforms[4];
  const mesh = wall();
  assert.ok(mesh?.isMesh);
  const size = new T.Box3().setFromObject(mesh).getSize(new T.Vector3());
  assert.ok(size.x > (right - left) * 0.9 && size.x <= right - left);
  assert.ok(texts.includes('~/nau  /  04'));
  for (const row of rows.slice(0, 6)) {
    assert.ok(texts.includes(row.title));
    assert.ok(texts.includes(row.author));
  }
  assert.equal(images.length, 6);
  assert.ok(
    images.every((i) => i.crossOrigin === 'anonymous' && i.referrerPolicy === 'no-referrer')
  );
  assert.equal(overlayPick(displays, mesh, 0.5, 0.5).path, '/guestbook');
  const map = mesh.material.map;
  const start = map.offset.y;
  displays.page(1);
  tick(5, false);
  assert.notEqual(map.offset.y, start);
  const version = map.version;
  for (let i = 0; i < 10; i++) tick(5, false);
  assert.notEqual(map.offset.y, start);
  assert.equal(map.version, version);
  assert.equal(images.length, 7);
  assert.equal(images[0].src, undefined);
  assert.match(count.textContent, /^02/);
  tick(3);
  assert.equal(mesh.visible, false);
  assert.ok(images.slice(0, 7).every((i) => !i.src && !i.onload));
});

function overlayPick(displays, mesh, x, y) {
  return displays.pick({ intersectObject: () => [{ object: mesh, uv: { x, y } }] });
}

test('phone displays fit three entries, stop on reduced motion and clear stale notes', (t) => {
  const { displays, tick, texts, controls, count, images } = setup(t, true);
  const demo = rows.slice(0, 3).map((row, pilot) => ({ ...row, pilot }));
  displays.setFeed(5, demo);
  tick();
  for (const row of demo) assert.ok(texts.includes(row.title));
  const mesh = displays.root.getObjectByName('Guestbook projection');
  assert.equal(images.length, 1);
  assert.equal(images[0].src, '/assets/pilots.webp');
  assert.equal(controls.hidden, false);
  assert.equal(overlayPick(displays, mesh, 0.36, 0.045).changed, true);
  tick();
  assert.match(count.textContent, /^03/);
  const offset = mesh.material.map.offset.y;
  tick();
  assert.equal(mesh.material.map.offset.y, offset);
  texts.length = 0;
  displays.setFeed(5, []);
  tick();
  assert.equal(controls.hidden, true);
  assert.ok(!texts.includes('Note 0'));
  assert.ok(!texts.includes('01 / 01'));
  assert.equal(overlayPick(displays, mesh, 0.36, 0.045).path, '/guestbook');
  assert.ok(images.every((i) => !i.src));
});

test('the centre of the projection folds away on approach with fixed ends and no texture uploads', (t) => {
  const { displays, tick } = setup(t, true);
  displays.setFeed(5, rows);
  tick(5, false);
  const mesh = displays.root.getObjectByName('Guestbook projection');
  const before = new T.Box3().setFromObject(mesh);
  const version = mesh.material.map.version;
  tick(5, false, -45);
  const after = new T.Box3().setFromObject(mesh);
  assert.ok(after.min.z < before.min.z - 1);
  assert.ok(Math.abs(after.max.z - before.max.z) < 0.001);
  assert.equal(before.min.x, after.min.x);
  assert.equal(before.max.x, after.max.x);
  assert.equal(mesh.material.map.version, version);
  tick(5, true, -45);
  assert.equal(mesh.position.z, -0.55);
});

test('the tour shows an About portrait first and project covers on the Work platform', (t) => {
  const { tick, texts, images, camera, controls } = setup(t);
  camera.position.z = -7;
  tick(1);
  assert.ok(texts.includes('~/nau  /  02'));
  assert.ok(texts.includes('VIEW PROFILE  ↗'));
  assert.equal(images.at(-1).src, '/assets/avatar.webp');
  camera.position.z = -17;
  tick(1);
  assert.equal(controls.hidden, true, 'the camera passed through the projector');
  camera.position.z = -22;
  tick(3);
  assert.ok(texts.includes('~/nau  /  05'));
  assert.ok(texts.includes('OPEN PROJECT  ↗'));
  assert.match(images.at(-1).src, /^\/assets\/work\/.+\.webp$/);
  assert.equal(controls.hidden, false);
});

test('names, unbroken tokens and failed portraits stay bounded while paging', (t) => {
  const { displays, tick, texts, images } = setup(t);
  const feed = rows.slice(0, 7);
  feed[0] = { ...feed[0], author: 'x'.repeat(200), title: '🟧'.repeat(300) };
  displays.setFeed(5, feed);
  tick();
  const snippets = texts.filter((v) => v.endsWith('…'));
  assert.ok(snippets.length >= 3);
  assert.ok(snippets.every((v) => v.length <= 32 && !v.includes('\uFFFD') && v.isWellFormed()));
  images[0].onerror();
  displays.page(1);
  tick();
  displays.page(-1);
  tick();
  assert.equal(images.length, 7, 'do not keep requesting a blocked portrait');
});
