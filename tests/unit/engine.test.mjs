import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { createPrintPass } from '../../src/game/render/print-pass.js';
import { budgetMirror, createRenderBudget, devicePreset } from '../../src/game/render-budget.js';
import { createRooftop } from '../../src/game/environment/rooftop.js';

const near = (a, b, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) < tolerance, a + ' should approach ' + b);

function sample(budget, frames, ms, cpu = 3) {
  const changes = [];
  for (let i = 0; i < frames; i++) if (budget.sample(ms, cpu)) changes.push(budget.mode);
  return changes;
}
test('only sustained frame pressure changes the budget, then a longer healthy interval restores it', () => {
  const b = createRenderBudget();
  assert.equal(b.mode, 'full');
  for (let i = 0; i < 12; i++) {
    sample(b, 30, 16.667);
    b.sample(405, 143);
  }
  assert.equal(b.mode, 'full');
  b.reset();
  assert.deepEqual(sample(b, 31, 40), []);
  b.sample(5000, 1);
  assert.deepEqual(sample(b, 37, 40), []);
  assert.deepEqual(sample(b, 1, 40), ['balanced']);
  assert.equal(b.direct, false);
  assert.deepEqual(sample(b, 75, 18.9), []);
  assert.deepEqual(sample(b, 150, 16.66), []);
  assert.deepEqual(sample(b, 180, 16.66), ['full']);
  b.reset();
  assert.deepEqual(sample(b, 450, 34, 56), ['balanced', 'lite', 'economy']);
  assert.equal(b.direct, true);
  b.setQuality('lite');
  assert.equal(b.mode, 'lite');
  assert.deepEqual(sample(b, 2200, 16.5), []);
  assert.equal(b.preset, 'lite');
  assert.equal(b.direct, true);
  b.setQuality('full');
  assert.equal(b.mode, 'full');
  for (const ms of [0, NaN, -1, Infinity]) assert.equal(b.sample(ms, 3), false);
  assert.equal(b.mode, 'full');
});

test('Auto treats missing hardware hints conservatively and honors low memory and Save Data', () => {
  const fast = { hardwareConcurrency: 16, deviceMemory: 8 };
  assert.equal(devicePreset(fast, false), 'full');
  assert.equal(devicePreset(fast, true), 'lite');
  assert.equal(devicePreset({}, false), 'balanced');
  assert.equal(devicePreset({ ...fast, connection: { saveData: true } }, false), 'lite');
  for (const hint of ['hardwareConcurrency', 'deviceMemory']) {
    assert.equal(devicePreset({ ...fast, [hint]: 4 }, false), 'lite');
    assert.equal(devicePreset({ ...fast, [hint]: 2 }, false), 'economy');
  }
});

test('sustained single-digit FPS sheds a tier in six frames without reacting to startup spikes', () => {
  const b = createRenderBudget({ automatic: 'balanced' });
  assert.deepEqual(sample(b, 5, 275), []);
  assert.deepEqual(sample(b, 28, 16), []);
  b.reset();
  assert.deepEqual(sample(b, 6, 275), ['lite']);
  assert.deepEqual(sample(b, 6, 200), ['economy']);
  assert.equal(b.fpsLimit, 30);
});

test('a 30 FPS cap is not load, and identical slow samples still refresh the meter', () => {
  const b = createRenderBudget({ automatic: 'balanced' });
  b.setLimit('30');
  assert.deepEqual(sample(b, 400, 1000 / 30), []);
  assert.equal(b.mode, 'balanced');
  near(b.frameMs, 1000 / 30);
  b.setLimit('auto');
  assert.equal(b.fpsLimit, 60);
  assert.deepEqual(sample(b, 24, 200), ['lite', 'economy']);
  assert.equal(b.fpsLimit, 30);
  const windows = b.windows;
  sample(b, 24, 200);
  assert.equal(b.windows, windows + 2);
  near(b.frameMs, 200);
  b.setLimit('60');
  assert.equal(b.fpsLimit, 60);
  b.setLimit('invalid');
  b.setQuality('invalid');
  assert.equal(b.mode, 'balanced');
  assert.equal(b.limit, 'auto');
});

test('all quality rungs respect physical pixel ceilings and a manual Saver choice on either device', () => {
  for (const compact of [false, true]) {
    const b = createRenderBudget({ compact });
    assert.equal(b.mode, compact ? 'lite' : 'full');
    b.setQuality('full');
    const visited = new Set();
    const sizes = [
      [360, 800],
      [390, 844],
      [768, 1024],
      [1280, 800],
      [1440, 900],
      [3840, 2160],
    ];
    for (let i = 0; i < 300; i++) {
      const rank = ['full', 'balanced', 'lite', 'economy'].indexOf(b.mode);
      visited.add(rank);
      const cap = (compact ? [770000, 560000, 395000, 235000] : [1650000, 1070000, 520000, 320000])[
        rank
      ];
      for (const [w, h] of sizes) {
        const size = b.size(w, h, 3);
        assert.ok(size.width * size.height <= cap);
        assert.ok(size.ratio <= (compact ? 1.33 : 1.5));
        assert.ok(b.size(w, h, 0.85).ratio <= 0.85);
        near(size.width / size.height, w / h, 0.007);
      }
      b.sample(65, 5);
    }
    assert.deepEqual([...visited], [0, 1, 2, 3]);
    b.setQuality('lite');
    sample(b, 1500, 16.1);
    assert.equal(b.mode, 'lite');
  }
});

test('only a ready desktop HDR environment gets batched before the first render', () => {
  for (const [compact, hdr, ready] of [
    [true, true, true],
    [false, false, true],
    [false, true, false],
    [false, true, true],
  ]) {
    const scene = new T.Scene();
    const view = new T.PerspectiveCamera();
    const texture = new T.Texture();
    if (ready) scene.environment = texture;
    const events = [];
    const post = createPrintPass(
      {
        setRenderTarget() {},
        compile: (world, camera) => {
          assert.equal(world, scene);
          assert.equal(camera, view);
          events.push('compile');
        },
        render: (world) => {
          if (world === scene) events.push('draw');
        },
      },
      { compact, hdr }
    );
    try {
      post.resize(640, 384, 'balanced');
      post.draw(scene, view, 0, 0);
      scene.environment = texture;
      post.draw(scene, view, 1, 0);
      const expected = !compact && hdr && ready ? ['compile', 'draw', 'draw'] : ['draw', 'draw'];
      assert.deepEqual(events, expected);
    } finally {
      texture.dispose();
      post.dispose();
    }
  }
});

test('Light never renders a second mirrored city, and compact Full uses a single grade without bloom', () => {
  for (const compact of [true, false]) {
    const roof = createRooftop({ compact, hdr: true });
    const reflect = roof.root.onBeforeRender;
    const mirror = budgetMirror(roof.root, compact);
    const calls = [];
    const renderer = {
      setRenderTarget: (t) => {
        if (t) calls.push(t.width);
      },
      render: (obj) => calls.push(obj),
    };
    const post = createPrintPass(renderer, { compact, hdr: true });
    try {
      for (const mode of ['full', 'balanced', 'lite', 'economy', 'full']) {
        mirror.setMode(mode);
        const live = !compact && mode === 'full';
        assert.equal(roof.root.getRenderTarget().width, live ? 512 : 1);
        assert.equal(roof.root.onBeforeRender === reflect, live);
        mirror.update(100, true);
        assert.equal(roof.root.onBeforeRender === reflect, live, 'mode changes need a fresh image');
        mirror.update(115, true);
        assert.notEqual(roof.root.onBeforeRender, reflect, 'reuse a recent moving reflection');
        mirror.update(130, true);
        assert.equal(roof.root.onBeforeRender === reflect, live, 'refresh after 30 ms');
        mirror.update(135, false);
        assert.equal(roof.root.onBeforeRender === reflect, live, 'stationary orbit stays precise');
        if (!live) roof.root.onBeforeRender();
        post.resize(513, 824, mode);
      }
      post.resize(640, 384, compact ? 'full' : 'balanced');
      let warmAfter;
      post.draw(new T.Scene(), new T.PerspectiveCamera(), 2, 0, () => {
        warmAfter = calls.length;
      });
      assert.equal(warmAfter, 2, 'warm programs while the travel render target is bound');
      assert.equal(calls.length, 3);
      assert.equal(calls[0], 640);
      assert.equal(calls[2].children[0].material.uniforms.shafts.value, false);
    } finally {
      mirror.dispose();
      assert.equal(roof.root.onBeforeRender, reflect);
      post.dispose();
      roof.dispose();
    }
  }
});
