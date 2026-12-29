import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { platforms, stops } from '../../src/shared/paths.js';
import { createMovement, slideAmount, slideDuration } from '../../src/game/controls/movement.js';
import { createRunner } from '../../src/game/character/runner.js';
import { createAnimator } from '../../src/game/character/poses.js';

const idle = { x: 0, z: 0 };
const run = { x: 1, z: 0, sprint: true };
const simulate = (obstacles = []) => createMovement(platforms, obstacles);
function advance(m, frames, input = idle, dt = 0.01) {
  for (let i = 0; i < frames; i++) m.tick(dt, input, 0);
  return m.state;
}

test('a slide uses existing speed, stops stepping and loses momentum until the stick takes over', () => {
  for (const sprint of [false, true]) {
    const m = simulate();
    m.fly(5, true);
    assert.equal(m.slide(), false);
    const s = advance(m, 16, { ...run, sprint });
    assert.ok(m.slide());
    assert.equal(s.slide, slideDuration);
    assert.equal(m.slide(), false);
    assert.equal(m.usePower(3), false);
    const cycle = s.cycle;
    const before = s.speed;
    m.tick(0.01, idle, 0);
    let speed = s.speed;
    assert.ok(speed > before * 1.2 && speed <= 9.25);
    for (let i = 1; i < Math.round(slideDuration / 0.01) - 1; i++) {
      m.tick(0.01, { x: 0, z: -1 }, 0);
      assert.ok(s.speed > 0 && s.speed < speed);
      assert.ok(s.z < 0 && s.vx > 0);
      assert.equal(s.cycle, cycle);
      speed = s.speed;
    }
    advance(m, 3);
    assert.equal(s.slide, 0);
    assert.equal(m.slide(), false);
    assert.ok(advance(m, 18, { ...run, x: -1 }).speed > 5);
  }
});

test('a released slide covers the same distance across display rates, including slow frames', () => {
  for (const sprint of [false, true]) {
    const distances = [];
    for (const fps of [12, 24, 30, 60, 90, 120, 144, 240]) {
      const m = simulate();
      m.fly(5, true);
      m.state.x = platforms[4][0] + 1;
      const s = advance(m, 4, { ...run, sprint }, 0.1);
      const start = s.x;
      assert.ok(m.slide());
      advance(m, fps * 2, idle, 1 / fps);
      const distance = s.x - start;
      assert.ok(
        Math.abs(distance - (sprint ? 5.5 : 3.3)) < 0.1,
        sprint + ' at ' + fps + ' fps: ' + distance
      );
      assert.equal(s.speed, 0);
      assert.equal(s.slide, 0);
      assert.ok(m.canStand(s.x, s.z));
      distances.push(distance);
    }
    assert.ok(Math.max(...distances) - Math.min(...distances) < 0.01);
  }
});

test('a slide sweeps thin furniture and walls without holding movement after contact', () => {
  const m = simulate([[1.45, 1.47, -1, 1]]);
  advance(m, 15, run);
  assert.ok(m.slide());
  const s = advance(m, 2, idle, 0.095);
  assert.ok(Math.abs(s.x - 1.24) < 1e-6);
  assert.equal(s.slide, 0);
  assert.equal(s.speed, 0);
  advance(m, 14, { x: -1, z: 0 });
  assert.ok(s.x < 1);
  m.enterComputer();
  advance(m, 37, run);
  assert.ok(m.slide());
  advance(m, 7, idle, 0.095);
  assert.equal(s.x, 3.5);
  assert.equal(s.slide, 0);
});

test('jump releases the slide while keeping horizontal speed, travel clears it', () => {
  const m = simulate();
  const s = advance(m, 15, run);
  assert.ok(m.slide());
  advance(m, 9);
  const speed = s.speed;
  m.jump();
  m.tick(0.01, idle, 0);
  assert.ok(s.vy > 0 && s.speed > speed * 0.95);
  assert.equal(s.slide, 0);
  assert.equal(m.slide(), false);
  advance(m, 24);
  assert.ok(s.speed > speed * 0.75 && !s.grounded, 'A released thumb should carry the slide jump');
  for (const clear of [() => m.fly(1), m.enterComputer, m.home]) {
    m.home();
    advance(m, 12, run);
    assert.ok(m.slide());
    clear();
    assert.equal(s.slide, 0);
    assert.equal(m.slide(), false);
  }
});

test('a skid into a roof edge stops immediately and restores steering without a forced reset', () => {
  const m = simulate();
  m.fly(1, true);
  const s = m.state;
  s.x = platforms[0][1] - 1;
  s.z = stops[1].z;
  advance(m, 12, run);
  assert.ok(m.slide());
  advance(m, 20);
  assert.equal(s.area, 1);
  assert.equal(s.slide, 0);
  assert.equal(m.slide(), false);
  assert.equal(s.speed, 0);
  assert.ok(s.x > 5.5 && s.x < 6 && s.y === 0 && m.canStand(s.x, s.z));
  advance(m, 15, { ...run, x: -1 });
  assert.ok(m.slide());
});

test('a reverse input brakes a slide early, while its camera amount ramps smoothly on both ends', () => {
  const m = simulate();
  const s = advance(m, 14, run);
  m.slide();
  const x = s.x;
  advance(m, 25, { ...run, x: -1 });
  assert.equal(s.slide, 0);
  assert.ok(s.vx < 0 && s.x < x + 0.6);
  assert.equal(slideAmount(slideDuration), 0);
  assert.equal(slideAmount(0), 0);
  assert.equal(slideAmount(slideDuration * 0.5), 1);
  for (const t of [0.05, slideDuration - 0.05]) assert.ok(slideAmount(t) > 0 && slideAmount(t) < 1);
});

test('both rigs brace on one knee, keep soles above the deck and recover when interrupted', () => {
  for (const compact of [true, false]) {
    const actor = createRunner({ compact });
    try {
      for (const frames of [18, 25]) {
        const animate = createAnimator(actor);
        const m = simulate();
        let time = 0;
        const step = (input) => {
          const s = m.tick(1 / 60, input, 0);
          time += 1 / 60;
          animate(s, 0, 1 / 60, time, 0, false, 0);
          actor.root.updateMatrixWorld(true);
          return actor.bones.hips.position.y;
        };
        for (let i = 0; i < frames; i++) step(run);
        assert.ok(m.slide());
        let height = actor.bones.hips.position.y;
        for (let i = 0; i < 16; i++) {
          const next = step(idle);
          assert.ok(Math.abs(next - height) < 0.095);
          height = next;
          for (const foot of [actor.bones.leftFoot, actor.bones.rightFoot])
            for (const toe of [-0.1, 0.216])
              assert.ok(new Vector3(0, -0.12, toe).applyMatrix4(foot.matrixWorld).y >= -0.001);
        }
        const knees = [actor.bones.leftShin, actor.bones.rightShin].map(
          (bone) => new Vector3().setFromMatrixPosition(bone.matrixWorld).y
        );
        assert.ok(Math.min(...knees) > 0.085 && Math.min(...knees) < 0.135);
        assert.ok(Math.max(...knees) > 0.36);
        m.jump();
        for (let i = 0; i < 12; i++) {
          const next = step(idle);
          assert.ok(Math.abs(next - height) < 0.11);
          height = next;
        }
        assert.ok(height > 0.78);
        for (let i = 0; i < 80; i++) step(idle);
        assert.ok(actor.bones.hips.position.y > 0.9);
      }
    } finally {
      actor.dispose();
    }
  }
});
