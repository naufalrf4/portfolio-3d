import { test } from 'node:test';
import assert from 'node:assert/strict';
import { platforms } from '../../src/game/environment/district.js';
import { createMovement } from '../../src/game/controls/movement.js';
import { createRunner } from '../../src/game/character/runner.js';
import { createAnimator } from '../../src/game/character/poses.js';
import { createPowers } from '../../src/game/render/powers.js';
import { createEffects } from '../../src/game/render/effects.js';
import { pilots } from '../../src/shared/pilots.js';

const still = { x: 0, z: 0 };
const south = { x: 0, z: 1, sprint: true };
const east = { x: 1, z: 0, sprint: true };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' should be ' + b);

function start(area, x, z, pilot = 0) {
  const m = createMovement(platforms, []);
  m.openPaths();
  m.setPilot(pilot);
  Object.assign(m.state, { area, x, z, travelling: true });
  assert.ok(m.canStand(x, z));
  return m;
}

function finish(m, input = still, dt = 1 / 60, yaw = 0) {
  const s = m.state;
  const launch = s.leap;
  assert.ok(launch);
  let gap = false,
    height = 0;
  for (let i = 0; i < 300 && s.leap; i++) {
    const { x, z } = s;
    m.tick(dt, input, yaw);
    assert.equal(s.flight, null);
    assert.ok(Math.hypot(s.x - x, s.z - z) <= 10 * dt + 0.000001, 'continuous horizontal velocity');
    if (!s.leap) break;
    assert.equal(s.grounded, false);
    assert.equal(s.jumpHint, null);
    assert.equal(s.area, launch.from);
    near(s.y, launch.lift * launch.elapsed - 0.5 * launch.gravity * launch.elapsed ** 2);
    assert.ok(s.y > 0);
    gap ||= s.leap.overGap;
    height = Math.max(height, s.y);
  }
  assert.equal(s.leap, null);
  return { gap, height };
}

test('Shift+S and Jump from Work clear the open gap to Contact on every pilot without an ability', () => {
  const peaks = new Set();
  for (let pilot = 0; pilot < 6; pilot++) {
    for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.09]) {
      const m = start(3, 14, -26, pilot),
        s = m.state;
      for (let i = 0; i < 130 && s.z < -22; i++) m.tick(dt, south, 0);
      const h = s.jumpHint;
      assert.equal(h.from, 3);
      assert.equal(h.to, 4);
      assert.equal(h.ready, true);
      assert.equal(h.sprint, true);
      near(h.gap, 4);
      near(h.distance, -20 - s.z);
      m.jump();
      m.tick(dt, south, 0);
      assert.equal(s.leap.pilot, pilot);
      m.jump();
      assert.equal(m.usePower(2), false);
      const { gap, height } = finish(m, still, dt);
      if (dt === 1 / 120) peaks.add(height.toFixed(2));
      assert.ok(gap);
      assert.equal(s.area, 4);
      assert.equal(s.jumpsLanded, 1);
      assert.equal(s.grounded, true);
      assert.equal(s.power, 0);
      assert.equal(s.y, 0);
      assert.equal(s.x, 14);
      assert.ok(s.z >= -16 && s.z < -12.5);
      assert.ok(s.landing > 0);
      m.tick(0.05, still, 0);
      assert.equal(s.grounded, true, 'no second launch while airborne');
    }
  }
  assert.equal(peaks.size, 6);
});

test('a running slide still clears the gap when the thumb eases off sprint to jump', () => {
  for (const input of [still, { x: 0, z: 0.4 }]) {
    const m = start(3, 14, -23.5);
    const s = m.state;
    for (let i = 0; i < 20; i++) m.tick(0.01, south, 0);
    assert.ok(m.slide());
    m.tick(0.08, input, 0);
    assert.ok(s.jumpHint?.ready);
    m.jump();
    m.tick(0.02, input, 0);
    assert.equal(s.slide, 0);
    assert.ok(finish(m, input).gap);
    assert.equal(s.area, 4);
    assert.ok(m.canStand(s.x, s.z));
  }
});

test('every outdoor roof has a return jump away from its bridges, including a six metre span', () => {
  // The facing edges, held at least 1.3 m off the centre of each skyway.
  const routes = [
    [1, 5, -4.5, -16, -4.5, -20],
    [1, 6, -6, -14.4, -7, -14.4],
    [1, 4, 6, -14.4, 10, -14.4],
    [5, 3, 0, -22.7, 6, -22.7],
    [5, 11, -9, -29, -9, -35],
    [5, 6, -8.7, -20, -8.7, -16],
    [3, 12, 13, -31, 13, -35],
    [3, 4, 14, -20, 14, -16],
    [12, 11, 1, -39, -3, -39],
    [6, 9, -12, -9, -12, -4],
    [4, 10, 13, -9, 13, -4],
    [9, 7, -12, 4, -12, 7.5],
    [10, 8, 12, 4, 12, 7.5],
    [2, 7, -5, 9, -7, 9],
    [2, 8, 5, 9, 7, 9],
  ];
  const visited = new Set();
  for (const [a, b, x1, z1, x2, z2] of routes)
    for (const reverse of [false, true])
      for (let pilot = 0; pilot < 6; pilot++) {
        const side = reverse ? -1 : 1;
        const dx = Math.sign(x2 - x1) * side,
          dz = Math.sign(z2 - z1) * side;
        const x = (reverse ? x2 : x1) - dx * 0.93,
          z = (reverse ? z2 : z1) - dz * 0.93;
        const from = reverse ? b : a,
          to = reverse ? a : b;
        const m = start(from, x, z, pilot),
          s = m.state;
        const yaw = Math.atan2(dx, dz);
        const touch = { x: 0, z: 0.96, sprint: true };
        m.tick(0.01, touch, yaw);
        const label = from + ' to ' + to + ' pilot ' + pilot;
        assert.equal(s.jumpHint?.to, to, label);
        assert.equal(s.jumpHint?.ready, true, label);
        m.jump();
        m.tick(0.01, touch, yaw);
        assert.ok(finish(m, touch, 1 / 30, yaw).gap, label);
        assert.equal(s.area, to, label);
        assert.equal(s.jumpsLanded, 1, label);
        assert.equal(s.bridge, null, label);
        assert.ok(m.canStand(s.x, s.z));
        visited.add(to);
      }
  assert.equal(visited.size, 12);
});

test('short launches and sprinting into an unsupported edge leave the player in control on their roof', () => {
  for (const reason of ['walk', 'early', 'miss', 'off']) {
    const m =
      reason === 'early'
        ? start(5, -2.65, -22.7)
        : reason === 'miss'
          ? start(3, 17, -26)
          : start(3, 14, -21.5);
    const s = m.state,
      from = s.area;
    const input =
      reason === 'walk'
        ? { ...south, sprint: false }
        : reason === 'early' || reason === 'miss'
          ? east
          : south;
    m.tick(1 / 60, input, 0);
    if (reason === 'miss') assert.equal(s.jumpHint, null);
    else assert.equal(s.jumpHint.ready, reason === 'off');
    if (reason !== 'off') m.jump();
    const dt = [1 / 60, 1 / 120, 1 / 24, 0.1];
    for (let i = 0; i < 64; i++) {
      m.tick(dt[i % dt.length], input, 0);
      assert.equal(s.leap, null, reason);
      assert.equal(s.area, from, reason);
      assert.ok(m.canStand(s.x, s.z) && s.y >= 0, reason);
    }
    assert.equal(s.jumpsLanded, 0);
    assert.equal(s.grounded, true);
    assert.equal(s.speed, 0);
    const { x, z } = s;
    m.tick(0.1, { x: -input.x, z: -input.z }, 0);
    assert.ok(Math.hypot(s.x - x, s.z - z) > 0.1);
  }
});

test('hard reversals and side steering still land on the previewed roof without a correction snap', () => {
  for (const pilot of pilots.keys()) {
    for (const steer of [east, { x: -1, z: 0 }, { x: 0, z: -1 }]) {
      const m = start(3, 14, -21.5, pilot);
      m.jump();
      m.tick(1 / 60, south, 0);
      assert.equal(m.state.leap.to, 4);
      const { gap } = finish(m, steer, 1 / 120);
      assert.ok(gap);
      assert.equal(m.state.area, 4);
      assert.ok(m.canStand(m.state.x, m.state.z));
      assert.equal(m.state.jumpsLanded, 1);
      assert.equal(m.state.y, 0);
    }
  }
});

test('a thumb release at takeoff carries momentum, powers extend the arc, and Home cancels cleanly', () => {
  const m = start(3, 14, -22.75),
    s = m.state;
  m.tick(0.1, south, 0);
  m.jump();
  m.tick(0.01, still, 0);
  assert.equal(s.leap.to, 4);
  finish(m);
  assert.equal(s.jumpsLanded, 1);
  for (const pilot of [1, 2, 4]) {
    const power = start(5, -2.2, -22.7, pilot),
      p = power.state;
    power.tick(0.01, east, 0);
    assert.equal(p.jumpHint.ready, false);
    assert.equal(power.usePower(pilot), true);
    if (pilot === 1) power.jump();
    power.tick(0.01, { x: 1, z: 0 }, 0);
    assert.equal(p.leap.pilot, pilot);
    assert.equal(p.leap.sprint, true);
    assert.equal(p.leap.ready, true);
    const { height } = finish(power);
    if (pilot !== 1) assert.ok(height > 2.4);
    assert.equal(p.area, 3);
    assert.equal(p.jumpsLanded, 1);
    power.home();
    assert.equal(p.leap, null);
    assert.equal(p.jumpHint, null);
    assert.equal(p.grounded, true);
    assert.equal(p.area, 0);
    assert.equal(p.paths, false);
  }
});

test('no roof assist in the Studio, circuit or occupied skyway; switching pilot never redirects a jump', () => {
  const m = createMovement(platforms, []),
    s = m.state;
  for (const cyber of [false, true]) {
    if (cyber) m.enterComputer();
    for (let i = 0; i < 35; i++) {
      if (i % 10 === 0) m.jump();
      m.tick(0.07, east, 0);
      assert.equal(s.jumpHint, null);
      assert.equal(s.leap, null);
    }
  }
  const bridge = start(5, -0.57, -25);
  bridge.tick(0.01, east, 0);
  assert.equal(bridge.state.jumpHint, null);
  bridge.jump();
  bridge.tick(0.1, east, 0);
  assert.equal(bridge.state.leap, null);
  const flight = start(3, 14, -21.7, 1);
  flight.jump();
  flight.tick(0.1, south, 0);
  flight.setPilot(5);
  assert.equal(flight.state.leap.pilot, 1);
  flight.fly(1, false, 3);
  assert.equal(flight.state.leap, null);
  assert.equal(flight.state.flight.via, 'rail');
  flight.tick(4, still, 0);
  assert.equal(flight.state.area, 1);
  assert.equal(flight.state.jumpsLanded, 0);
});

test('six apex poses stay finite on both rigs, reduce motion and hide floor shadows over empty air', () => {
  for (const compact of [false, true]) {
    const actor = createRunner({ compact });
    const animate = createAnimator(actor),
      powers = createPowers(actor, platforms),
      effects = createEffects();
    const poses = new Set();
    try {
      for (let pilot = 0; pilot < 6; pilot++) {
        const m = start(3, 14, -21.8, pilot),
          s = m.state;
        actor.setRole(pilots[pilot]);
        powers.setRole(pilots[pilot]);
        effects.setRole(pilots[pilot]);
        m.jump();
        for (let i = 0; i < 60; i++) {
          m.tick(0.01, south, 0);
          animate(s, pilot, 0.01, i * 0.01, 0, false, 0);
          if (s.leap.t >= 0.5) break;
        }
        assert.equal(s.leap.overGap, true);
        actor.root.updateMatrixWorld(true);
        const joints = Object.values(actor.bones);
        assert.ok(joints.every((b) => b.matrixWorld.elements.every(Number.isFinite)));
        poses.add(
          actor.bones.torso.quaternion
            .toArray()
            .map((v) => v.toFixed(2))
            .join(',')
        );
        powers.update(s, 0.5, false);
        effects.update(null, s, 0.5, false);
        assert.equal(effects.root.children[0].visible, false);
        assert.equal(powers.root.children[0].visible, false);
        assert.ok(powers.root.children.some((piece) => piece.visible));
        powers.update(s, 0.5, true);
        effects.update(null, s, 0.5, true);
        assert.ok(powers.root.children.every((piece) => !piece.visible));
        assert.ok(effects.root.children.every((piece) => !piece.visible));
      }
      assert.equal(poses.size, 6);
    } finally {
      powers.dispose();
      effects.dispose();
      actor.dispose();
    }
  }
});

test('an oblique takeoff leaves the bridge, and steering is stable across slow and fast frames', () => {
  const launch = () => {
    const m = start(5, -0.81, -25, 3);
    m.jump();
    m.tick(0.03, { x: 1, z: 0.32, sprint: true }, 0);
    assert.equal(m.state.leap.to, 3);
    assert.equal(m.state.leap.ready, true);
    return m;
  };
  const a = launch(),
    b = launch();
  const correction = { x: 1, z: 0.11 };
  for (let i = 0; i < 5; i++) a.tick(0.09, correction, 0);
  for (let i = 0; i < 90; i++) b.tick(0.005, correction, 0);
  for (const key of ['x', 'z', 'vx', 'vz', 'y', 'vy']) near(a.state[key], b.state[key]);
  finish(a);
  assert.equal(a.state.area, 3);
  assert.equal(a.state.jumpsLanded, 1);
});

test('Nau scans the real landing point, including clipped corners, with no course correction', () => {
  const m = start(3, 7.1, -28.83);
  const s = m.state,
    fx = createEffects();
  const dir = { x: -1, z: 0, sprint: true };
  try {
    assert.equal(m.usePower(0), true);
    m.tick(0.01, dir, 0);
    const hint = s.jumpHint;
    near(hint.gap, 6.25);
    assert.equal(hint.ready, true);
    fx.update(null, s, 0.01, false);
    const ring = fx.root.children[2];
    assert.equal(ring.visible, true);
    near(ring.position.x, s.x - hint.range);
    near(ring.position.z, s.z);
    const predicted = ring.position.clone();
    fx.update(null, s, 0.01, true);
    assert.equal(ring.visible, false);
    m.jump();
    m.tick(0.01, dir, 0);
    for (let i = 0; i < 100 && s.leap; i++)
      m.tick(Math.min(0.01, s.leap.duration - s.leap.elapsed), still, 0);
    assert.equal(s.area, 5);
    near(s.x, predicted.x);
    near(s.z, predicted.z);
    assert.equal(s.jumpsLanded, 1);
  } finally {
    fx.dispose();
  }
});
