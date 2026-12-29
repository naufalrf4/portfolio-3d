import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arcadeMarkup } from '../../src/features/play/arcade.js';
import { move, newRun, step, target } from '../../src/features/play/arcade-lanes.js';

function cross(run, random) {
  for (let i = 0; i < 180; i++) {
    const event = step(run, 1 / 60, random);
    if (event) return event;
  }
  assert.fail('The next gate never reached the player');
}

test('the static arcade gives a goal, controls and a no-script fallback', () => {
  const html = arcadeMarkup();
  assert.match(html, /<h1[^>]*>Packet <span>Rush/);
  assert.match(html, new RegExp(target + ' cubes'));
  assert.equal(html.match(/data-steer=/g).length, 2);
  assert.match(html, /<noscript>Enable JavaScript/);
  assert.match(html, /data-run[^>]+disabled>Start run/);
});

test('one hundred seeded courses allow perfect delivery with one move per row', () => {
  for (let seed = 1; seed <= 100; seed++) {
    let state = seed;
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    const run = newRun(random);
    for (let i = 0; i < target; i++) {
      const { cube, gates } = run.rows[0];
      assert(gates.length >= 1 && gates.length <= 2);
      assert.equal(new Set([cube, ...gates]).size, gates.length + 1);
      for (const lane of [cube, ...gates]) assert([-1, 0, 1].includes(lane));
      const delta = cube - run.lane;
      assert(Math.abs(delta) <= 1, 'Unreachable cube on seed ' + seed);
      if (delta) assert(move(run, delta));
      assert.equal(cross(run, random), i === target - 1 ? 'won' : 'caught');
      assert.equal(run.cubes, i + 1);
    }
    assert.equal(run.score, 4200);
    assert.equal(run.hull, 3);
  }
});

test('a gate costs one life and ends a run at zero', () => {
  const run = newRun();
  assert.deepEqual(
    Array.from({ length: 6 }, () => cross(run)),
    ['caught', 'hit', 'caught', 'hit', 'caught', 'lost']
  );
  assert.equal(run.hull, 0);
  assert.equal(run.score, 300);
  assert.equal(run.chain, 0);
  assert.equal(newRun().hull, 3);
});

test('lane boundaries, missed pickups and long frames remain fair', () => {
  const run = newRun();
  assert.equal(step(run, 40), undefined);
  assert.equal(run.passed, 0);
  assert(move(run, -1));
  assert(!move(run, -1));
  assert.equal(cross(run), 'missed');
  assert.equal(cross(run), 'caught');
  assert.equal(cross(run), 'hit');
  assert.equal(run.lane, -1);
  assert.equal(run.cubes, 1);
  assert.equal(run.hull, 2);
  assert(move(run, 1));
  assert(move(run, 1));
  assert(!move(run, 1));
});
