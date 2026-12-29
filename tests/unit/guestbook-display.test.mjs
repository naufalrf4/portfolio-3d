import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { createDisplays } from '../../src/game/environment/displays.js';
import { mixNotes } from '../../src/game/environment/visitor-wall.js';
import { drawPlate, projectionSource } from '../../src/game/environment/projection-paint.js';
import { platforms } from '../../src/game/environment/district.js';
import { pilots } from '../../src/shared/pilots.js';
import { stops } from '../../src/shared/paths.js';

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
    getAttribute(key) {
      return this[key];
    }
    removeAttribute(key) {
      delete this[key];
    }
  };
  const count = {},
    rotate = { setAttribute() {} };
  const controls = {
    querySelector: (s) => (s === 'small' ? count : rotate),
    closest: () => null,
    matches: () => false,
  };
  const displays = createDisplays({ compact, invalidate() {}, controls });
  t.after(() => {
    displays.dispose();
    for (const [name, value] of Object.entries(previous))
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
  });
  const camera = new T.PerspectiveCamera(53, compact ? 0.46 : 1.6);
  camera.position.set(-6.3, 2.2, -20.7);
  displays.setRole(pilots[0]);
  const tick = (area = 5, reduced = true, z = -25) =>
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
  const visible = rows.filter((row) => texts.includes(row.title));
  assert.equal(visible.length, 6);
  for (const row of visible) {
    assert.ok(texts.includes(row.title));
    assert.ok(texts.includes(row.author));
    assert.ok(images.some((image) => image.src === row.avatar));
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

test('picking the wall resolves the actual note in either column and either atlas page', (t) => {
  const { displays, tick, texts, camera } = setup(t);
  displays.setFeed(5, rows);
  tick();
  const mesh = displays.root.getObjectByName('Guestbook projection');
  const notes = () => texts.filter((label) => /^Note \d+$/.test(label));
  const choose = (x, y) => overlayPick(displays, mesh, x, y).selected.title;
  for (let i = 0; i < 2; i++) {
    const visible = notes().slice(-6);
    assert.equal(visible.length, 6);
    assert.equal(displays.selection().selected.title, visible[0]);
    for (let row = 0; row < 3; row++) {
      const y = 1 - (130 + row * 120) / 480;
      assert.equal(choose(0.5, y), visible[row]);
      assert.equal(choose(0.86, y), visible[3 + row]);
    }
    displays.page(1);
    tick();
  }
  const award = { title: 'Current award', path: '/achievements' };
  camera.position.set(0, 2.2, 16);
  displays.setFeed(2, [award]);
  tick(2);
  assert.deepEqual(displays.selection(), { path: '/achievements', selected: award });
});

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
  tick(5, false, -28);
  const after = new T.Box3().setFromObject(mesh);
  assert.ok(after.min.z < before.min.z - 1);
  assert.ok(Math.abs(after.max.z - before.max.z) < 0.001);
  assert.equal(before.min.x, after.min.x);
  assert.equal(before.max.x, after.max.x);
  assert.equal(mesh.material.map.version, version);
  tick(5, true, -28);
  assert.equal(mesh.position.z, -0.55);
});

test('the tour shows an About portrait first and project covers on the Work platform', (t) => {
  const { tick, texts, images, camera, controls } = setup(t);
  camera.position.z = -7;
  tick(1);
  assert.ok(texts.includes('~/nau  /  02'));
  assert.ok(texts.includes('VIEW PROFILE  →'));
  assert.equal(images.at(-1).src, '/assets/portrait.webp');
  camera.position.z = -17;
  tick(1);
  assert.equal(controls.hidden, true, 'the camera passed through the projector');
  camera.position.z = -22;
  tick(3);
  assert.ok(texts.includes('~/nau  /  05'));
  assert.ok(texts.includes('OPEN PROJECT  →'));
  assert.match(images.at(-1).src, /^\/assets\/work\/.+\.webp$/);
  assert.equal(controls.hidden, false);
});

test('names, unbroken tokens and failed portraits stay bounded while paging', (t) => {
  const { displays, tick, texts, images } = setup(t);
  const feed = rows.slice(0, 7).map((row) => ({
    ...row,
    author: 'x'.repeat(200),
    title: '🟧'.repeat(300),
  }));
  displays.setFeed(5, feed);
  tick();
  const snippets = texts.filter((v) => v.endsWith('…'));
  assert.ok(snippets.length >= 3);
  assert.ok(snippets.every((v) => v.length <= 32 && !v.includes('\uFFFD') && v.isWellFormed()));
  images[0].onerror();
  texts.length = 0;
  displays.page(1);
  tick();
  displays.page(-1);
  tick();
  assert.ok(texts.includes('X'), 'initials remain visible when the photo cannot be painted');
  assert.equal(images.length, 7, 'do not keep requesting a blocked portrait');
});

test('the island deals every visitor once per round and keeps the public timeline ordered', () => {
  let seed = 563;
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let n = 0; n <= rows.length; n++) {
    const original = Object.freeze(rows.slice(0, n));
    for (let i = 0; i < 16; i++) {
      const previous = n ? original[i % n] : undefined;
      const deck = mixNotes(original, previous, next);
      assert.equal(deck.length, n);
      assert.deepEqual(new Set(deck), new Set(original));
      if (n > 1) assert.notEqual(deck[0], previous);
    }
  }
});

test('paging back restores the shuffled note and a reader refresh keeps the current slide', (t) => {
  const { displays, tick, texts, count } = setup(t);
  displays.setFeed(5, rows);
  tick();
  const firstPage = () => texts.filter((s) => s.startsWith('Note '));
  const previous = firstPage();
  const map = displays.root.getObjectByName('Guestbook projection').material.map;
  texts.length = 0;
  displays.page(1, false);
  tick();
  assert.deepEqual(firstPage().slice(0, 5), previous.slice(1));
  const version = map.version;
  displays.setFeed(
    5,
    rows.map((row) => ({ ...row }))
  );
  tick();
  assert.equal(map.version, version);
  assert.equal(count.textContent, '02 / 25');
  texts.length = 0;
  displays.page(-1);
  tick();
  assert.deepEqual(firstPage(), previous);
  tick(3);
  texts.length = 0;
  tick(5);
  assert.notEqual(firstPage()[0], previous[0]);
});

test('each reader illustration is a local SVG and only public media can enter photo planes', () => {
  const sources = [4, 6, 7, 8, 10, 11, 12].map((area) => projectionSource(area, 0, {}));
  sources.push(...[1, 2, 3].map((i) => projectionSource(6, i, {})));
  for (const title of ['Aquarium', 'Protocol', 'Sensor', 'University', '<script>bad()'])
    sources.push(projectionSource(7, 1, { title }));
  assert.equal(new Set(sources).size, sources.length);
  for (const url of sources) {
    assert.ok(url.startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.doesNotMatch(decodeURIComponent(url), /<(?:image|script)|onload=|foreignObject/i);
  }
  const approved = 'https://assets.naufalrf.net/projects/board.webp';
  assert.equal(projectionSource(3, 0, { remote: approved }), approved);
  for (const url of [
    'data:image/svg+xml,%3Cscript',
    'https://example.org/logo.png',
    approved + '?token=test',
    '../profile.webp',
  ]) {
    assert.equal(projectionSource(3, 0, { image: url }), undefined);
    assert.equal(projectionSource(9, 0, { image: url }), '/assets/portrait.webp');
  }
  assert.equal(
    projectionSource(1, 0, { image: '/assets/profile/ipb-university.webp' }),
    '/assets/profile/ipb-university.webp'
  );
});

test('only the known portrait is cropped, with square proportions on About and CV', () => {
  const paints = [];
  const ctx = new Proxy(
    { drawImage: (...args) => paints.push(args) },
    { get: (obj, key) => obj[key] ?? (() => {}) }
  );
  const canvas = { getContext: () => ctx };
  const portrait = {
    getAttribute: () => '/assets/portrait.webp',
    naturalWidth: 1024,
    naturalHeight: 1024,
  };
  for (const area of [1, 9]) {
    drawPlate(canvas, area, portrait, pilots[0].primary, pilots[0].secondary);
    const [, x, y, w, h, , , destWidth, destHeight] = paints.pop();
    assert.equal(x, 1024 * 0.17);
    assert.equal(y, 1024 * 0.21);
    assert.equal(w, 1024 * 0.68);
    assert.equal(h, w);
    assert.equal(destWidth, destHeight);
  }
  const mark = {
    getAttribute: () => '/assets/profile/ipb.webp',
    naturalWidth: 300,
    naturalHeight: 200,
  };
  drawPlate(canvas, 1, mark, pilots[0].primary, pilots[0].secondary);
  const [image, , , width, height] = paints.pop();
  assert.equal(image, mark);
  assert.equal(width / height, 1.5);
});

test('only visible plates load and movement reuses the last upload', (t) => {
  const { displays, tick, images, camera } = setup(t);
  camera.position.z = 21;
  const art = displays.root.getObjectByName('Rooftop artwork');
  tick(4);
  assert.equal(images.length, 2);
  const stale = images[0].onload;
  tick(6);
  assert.ok(images.slice(0, 2).every((img) => !img.src && !img.onload));
  const current = images[2];
  current.complete = true;
  current.naturalWidth = 348;
  current.naturalHeight = 214;
  current.onload();
  const version = art.material.map.version;
  stale();
  for (let i = 0; i < 20; i++) tick(6, false);
  assert.equal(art.material.map.version, version);
  assert.equal(art.visible, true);
  assert.equal(images.length, 5);
  assert.equal(images.filter((i) => i.src).length, 3);
  tick(9);
  assert.equal(images.at(-1).src, '/assets/portrait.webp');
  assert.equal(
    overlayPick(displays, displays.root.getObjectByName('Rooftop copy'), 0.4, 0.5).path,
    '/cv'
  );
  Object.assign(images.at(-1), { complete: true, naturalWidth: 512, naturalHeight: 512 });
  images.at(-1).onload();
  assert.equal(overlayPick(displays, art, 0.4, 0.5).path, '/cv');
});

const projects = rows.map((_, i) => ({
  title: 'Work ' + i,
  image: 'work/item-' + i + '.webp',
  path: '/projects/item-' + i,
}));

test('a 25-project archive keeps only three pictures and preserves focus on refresh', (t) => {
  const { displays, tick, count, texts, images, camera } = setup(t, true);
  camera.position.set(14.12, 2.2, -21);
  displays.setFeed(3, projects);
  tick(3);
  const lead = displays.root.getObjectByName('Rooftop artwork');
  const preview = displays.root.getObjectByName('Rooftop preview 1');
  const last = displays.root.getObjectByName('Rooftop preview 2');
  assert.deepEqual(
    texts.filter((s) => s.startsWith('Work ')),
    ['Work 0', 'Work 1', 'Work 2']
  );
  assert.equal(images.length, 3);
  assert.equal(overlayPick(displays, preview, 0.5, 0.5).changed, true);
  assert.equal(count.textContent, '02 / 25');
  assert.equal(images.length, 4);
  assert.equal(images[0].src, undefined);
  assert.equal(images[1].src, '/assets/work/item-1.webp');
  const versions = () => [lead, preview, last].map((m) => m.material.map.version);
  const before = versions();
  displays.setFeed(
    3,
    projects.map((row) => ({ ...row }))
  );
  for (let i = 0; i < 20; i++) tick(3, false);
  assert.deepEqual(versions(), before);
  assert.equal(overlayPick(displays, last, 0.5, 0.5).changed, true);
  assert.equal(count.textContent, '04 / 25');
  assert.equal(images.filter((i) => i.src).length, 3);
  const selected = { ...projects[3], title: 'Updated by CMS' };
  displays.setFeed(3, [projects[7], selected]);
  tick(3);
  assert.equal(count.textContent, '02 / 02');
  assert.equal(last.visible, false);
  assert.equal(overlayPick(displays, lead, 0.5, 0.5).path, selected.path);
  displays.setFeed(3, [selected]);
  tick(3);
  assert.equal(preview.visible, false);
  assert.equal(images.filter((i) => i.src).length, 1);
});

test('real camera rays focus the third item before opening its route on phones and desktop', (t) => {
  const { displays, tick, camera } = setup(t);
  displays.setFeed(3, projects);
  for (const [width, height] of [
    [360, 800],
    [375, 667],
    [390, 844],
    [430, 700],
    [768, 1024],
    [568, 320],
    [667, 375],
    [844, 390],
    [1024, 768],
    [1280, 800],
    [1440, 900],
  ]) {
    const portrait = width < height;
    const elevation = T.MathUtils.degToRad(5);
    const radius = portrait ? 4.95 : 4.25;
    const lift = portrait ? 2 : 1.82;
    camera.fov = portrait ? 64 : 53;
    camera.setViewOffset(width, height, 0, portrait ? -height * 0.015 : 0, width, height);
    camera.position.set(
      stops[3].x + (portrait ? 0.12 : 0.71),
      lift + radius * Math.sin(elevation),
      stops[3].z + radius * Math.cos(elevation)
    );
    camera.lookAt(camera.position.x, lift, stops[3].z);
    camera.updateMatrixWorld();
    tick(3);
    const hit = (name) => {
      displays.root.updateMatrixWorld(true);
      const mesh = displays.root.getObjectByName('Rooftop ' + name);
      assert.equal(mesh.visible, true);
      const pos = mesh.getWorldPosition(new T.Vector3()).project(camera);
      assert.ok(Math.abs(pos.x) < 1 && Math.abs(pos.y) < 1, name + ' outside ' + width);
      if (name === 'preview 2') {
        const top = mesh
          .localToWorld(new T.Vector3(0, mesh.geometry.parameters.height / 2, 0))
          .project(camera);
        const hudBottom = portrait ? 111 : height <= 580 ? 50 : 128;
        assert.ok(((1 - top.y) * height) / 2 > hudBottom, 'Covered by HUD at ' + width);
      }
      const ray = new T.Raycaster();
      ray.setFromCamera(pos, camera);
      return displays.pick(ray);
    };
    assert.equal(hit('preview 2')?.changed, true);
    tick(3);
    assert.equal(hit('artwork')?.path, projects[2].path);
    displays.page(-2);
  }
});

test('text-only feeds reuse one illustration and stop when paused, hidden or down to one item', (t) => {
  const { displays, tick, controls, count, images, texts, camera } = setup(t);
  camera.position.set(-12, 2.2, 16);
  const feed = rows.slice(0, 5).map(({ title }) => ({ title, sub: 'Journal' }));
  displays.setFeed(7, feed);
  const previous = { setTimeout, clearTimeout };
  const timers = new Map();
  let serial = 0;
  function advance() {
    const next = timers.get(serial);
    timers.delete(serial);
    next();
  }
  try {
    globalThis.setTimeout = (fn) => {
      timers.set(++serial, fn);
      return serial;
    };
    globalThis.clearTimeout = (id) => timers.delete(id);
    tick(7, false);
    assert.equal(images.length, 1);
    assert.ok(feed.slice(0, 3).every((row) => texts.includes(row.title)));
    assert.equal(timers.size, 1);
    const rotate = controls.querySelector('.auto-slide');
    advance();
    tick(7, false);
    assert.equal(count.textContent, '02 / 05');
    rotate.onclick();
    tick(7, false);
    assert.equal(timers.size, 0);
    rotate.onclick();
    assert.equal(timers.size, 1);
    displays.setFeed(7, [feed[1]]);
    assert.equal(timers.size, 0);
    tick(7, false);
    assert.equal(controls.hidden, true);
    displays.setFeed(7, feed);
    tick(7, false);
    assert.equal(timers.size, 1);
    document.hidden = true;
    advance();
    assert.equal(timers.size, 0);
    document.hidden = false;
    tick(7, false);
    tick(7, true);
    assert.equal(timers.size, 0);
    assert.equal(images.length, 1);
  } finally {
    Object.assign(globalThis, previous);
  }
});
