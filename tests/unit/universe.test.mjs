import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { frameRide } from '../../src/game/controls/journey.js';
import { createMovement } from '../../src/game/controls/movement.js';
import { createRunner } from '../../src/game/character/runner.js';
import { createPowers } from '../../src/game/render/powers.js';
import { pilots } from '../../src/shared/pilots.js';
import { platforms, stops } from '../../src/shared/paths.js';

const rides = ['gate', 'aircar', 'boost', 'rail', 'levitate', 'glide'];
const roundTrip = [...stops.keys()].slice(1).concat(0);

test('phone framing keeps Byte’s nose and rear fins and Prism’s wingtips in view', () => {
  const movement = createMovement(platforms, []);
  const { state } = movement;
  const camera = new PerspectiveCamera(70, 360 / 800);
  const up = new Vector3(0, 1, 0);
  for (const id of [1, 5]) {
    movement.setPilot(id);
    const edges =
      id === 1
        ? [
            [1.07, 0.31, 1.76],
            [1.06, 0.92, -1.57],
          ]
        : [[2.1, 2.02, -0.61]];
    for (const index of roundTrip) {
      movement.fly(index);
      const half = state.flight.duration / 2;
      movement.tick(half);
      const center = new Vector3(state.x, state.y, state.z);
      const aim = center.clone();
      camera.position.set(state.x, state.y + 2, state.z + 4.56);
      frameRide(camera.position, aim, state, 1, true, camera.aspect);
      camera.lookAt(aim);
      camera.rotateZ(-0.045);
      camera.updateMatrixWorld();
      for (const side of [-1, 1]) {
        for (const [x, y, z] of edges) {
          const point = new Vector3(side * x, y, z);
          point.applyAxisAngle(up, state.heading).add(center).project(camera);
          assert.ok(
            Math.abs(point.x) <= 0.96,
            pilots[id].name + ' to ' + stops[index].name + ' at ' + point.x
          );
        }
      }
      movement.tick(half);
    }
  }
});

test('the selected pilot chooses every ride, regardless of destination, until landing', () => {
  const movement = createMovement(platforms, []);
  const { state } = movement;
  for (const pilot of pilots) {
    movement.setPilot(pilot.id);
    for (const index of roundTrip) {
      movement.fly(index);
      const flight = state.flight;
      assert.equal(flight.pilot, pilot.id, pilot.name + ' to ' + stops[index].name);
      assert.equal(flight.via, rides[pilot.id]);
      // Key presses may arrive before the first flight frame reaches the HUD.
      assert.equal(movement.setPilot((pilot.id + 1) % pilots.length), false);
      movement.tick(flight.duration);
      assert.equal(state.area, index);
      assert.equal(state.flight, null);
      assert.equal(state.y, 0);
    }
    movement.enterComputer();
    movement.fly(1);
    assert.equal(state.flight.via, 'gate');
    assert.equal(state.flight.pilot, pilot.id);
    movement.tick(state.flight.duration);
    movement.fly(0);
    assert.equal(state.flight.via, rides[pilot.id]);
    movement.tick(state.flight.duration);
  }
});

test('switching pilots cancels the old power without stopping a jump in mid-air', () => {
  const movement = createMovement(platforms, []);
  const { state } = movement;
  movement.setPilot(2);
  movement.fly(1, true);
  assert.equal(movement.usePower(2), true);
  const idle = { x: 0, z: 0 };
  movement.tick(0.1, idle, 0);
  const { y, vy } = state;
  assert.ok(y > 0 && vy > 0);
  movement.setPilot(4);
  assert.equal(state.power, 0);
  assert.equal(state.y, y);
  assert.equal(state.vy, vy);
  for (let i = 0; i < 16; i++) movement.tick(0.1, idle, 0);
  assert.ok(state.grounded);
  assert.equal(state.y, 0);
  movement.fly(5);
  assert.equal(state.flight.via, 'levitate');
});

test('all six studio reveals share a bounded trail, stop at rest and respect reduced motion', () => {
  const actor = createRunner({ compact: true });
  const powers = createPowers(actor, platforms);
  const { state } = createMovement(platforms, []);
  const trail = powers.root.children.find((child) => child.isInstancedMesh);
  const count = powers.root.children.length;
  const signatures = new Set();
  try {
    for (const pilot of pilots) {
      actor.setRole(pilot);
      powers.setRole(pilot);
      powers.update(state, 0.25, false, 0.5);
      assert.ok(trail.visible);
      assert.equal(powers.root.children.length, count);
      assert.ok(trail.instanceMatrix.array.every(Number.isFinite));
      signatures.add(trail.instanceMatrix.array.slice(0, 16).join(','));
      powers.update(state, 0.25, true, 0.5);
      assert.equal(trail.visible, false);
      powers.update(state, 0.65, false);
      assert.equal(trail.visible, false);
      assert.equal(state.power, 0);
    }
    assert.equal(signatures.size, pilots.length);
  } finally {
    powers.dispose();
    actor.dispose();
  }
});
