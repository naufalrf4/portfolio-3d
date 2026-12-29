import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { createRooftop } from '../../src/game/environment/rooftop.js';
import { createPrintPass } from '../../src/game/render/print-pass.js';
import { budgetMirror, createRenderBudget } from '../../src/game/render-budget.js';

function sample(budget, ms, cycle) {
  let seed = 173;
  let elapsed = 0;
  const changes = [];
  for (let i = 0; elapsed < ms; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const interval = cycle[i % cycle.length] + (seed / 2 ** 32 - 0.5);
    if (budget.sample(interval, 3)) changes.push(budget.mode);
    elapsed += interval;
  }
  return changes;
}

test('persistent mixed frame times lower quality, but isolated misses and short bursts do not', () => {
  const budget = createRenderBudget({ compact: true });
  assert.deepEqual(sample(budget, 8000, [16, 16, 16, 16, 33]), []);
  assert.deepEqual(sample(budget, 2400, [16.7, 33.3]), ['economy']);
  assert.deepEqual(sample(budget, 4200, [8.3]), []);
  assert.deepEqual(sample(budget, 2100, [8.3]), ['lite']);
  assert.deepEqual(sample(budget, 2400, [33.3]), ['economy']);
  assert.deepEqual(sample(budget, 18000, [8.3]), ['lite']);
});

test('severe pressure sheds one effect tier at a time, including immediately after a recovery', () => {
  const budget = createRenderBudget();
  assert.deepEqual(sample(budget, 2800, [64]), ['balanced', 'lite', 'economy']);
  assert.deepEqual(sample(budget, 6400, [16.6]), ['lite']);
  assert.deepEqual(sample(budget, 1300, [64]), ['economy']);
});

test('a settled mirror reuses its texture, but orbit, zoom and movement refresh it', () => {
  const roof = createRooftop({ compact: false, hdr: true });
  const camera = new T.PerspectiveCamera();
  const reflect = roof.root.onBeforeRender;
  const mirror = budgetMirror(roof.root, false);
  const refresh = (time, moving = false) => {
    mirror.update(time, moving, camera);
    return roof.root.onBeforeRender === reflect;
  };
  try {
    mirror.setMode('full');
    assert.equal(refresh(0), true);
    assert.equal(refresh(16), false);
    assert.equal(refresh(32), false);
    assert.equal(refresh(48), true);
    camera.rotateY(0.1);
    assert.equal(refresh(64), true);
    camera.fov += 1;
    assert.equal(refresh(80), true);
    camera.position.z += 0.05;
    assert.equal(refresh(96), true);
    assert.equal(refresh(112, true), false);
    assert.equal(refresh(128, true), true);
    mirror.setMode('balanced');
    assert.equal(refresh(400), false);
  } finally {
    mirror.dispose();
    roof.dispose();
  }
});

test('HDR keeps a small bloom buffer and caps pulse brightness, with no bloom in balanced mode', () => {
  const camera = new T.PerspectiveCamera();
  const scene = new T.Scene();
  const bloom = [];
  const strengths = [];
  const post = createPrintPass(
    {
      getClearColor() {},
      getClearAlpha: () => 1,
      setClearColor() {},
      clear() {},
      setRenderTarget(target) {
        if (target?.texture.name === 'UnrealBloomPass.bright')
          bloom.push(target.width * target.height);
      },
      render(object) {
        const uniforms = object.material?.uniforms;
        if (uniforms?.bloomStrength) strengths.push(uniforms.bloomStrength.value);
      },
    },
    { compact: false, hdr: true }
  );
  try {
    post.resize(1280, 800);
    post.draw(scene, camera, 0, 0);
    post.draw(scene, camera, 1, 1);
    post.resize(1280, 800, 'balanced');
    post.draw(scene, camera, 2, 1);
    assert.equal(bloom.length, 2);
    assert.ok(bloom.every((pixels) => pixels > 0 && pixels < 0.03 * 1280 * 800));
    assert.ok(strengths[0] > 0 && strengths[1] > strengths[0] && strengths[1] <= 0.2);
  } finally {
    post.dispose();
  }
});
