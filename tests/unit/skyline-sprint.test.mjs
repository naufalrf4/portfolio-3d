import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardFor, evaluateTurn, rounds, sprintMs } from '../../packages/contracts/src/arcade.ts';
import { move, newRun, queueAction, step } from '../../src/features/play/arcade-lanes.js';

const initial = { game: 'sprint', board: '10314', round: 0, lives: 3, score: 0, streak: 0 };

function advance(run, beforeGate = () => {}) {
  const duration = sprintMs(run.turn.round);
  for (let t = 0; t < duration - 1; t += 97)
    assert.equal(step(run, Math.min(97, duration - 1 - t)), undefined);
  beforeGate();
  return step(run, 1);
}

test('a gesture is held for only one gate and can change until the crossing', () => {
  const run = newRun(initial);
  assert.equal(advance(run), 'caught');
  assert.equal(move(run, -1), true);
  assert.equal(advance(run), 'caught');
  assert.equal(queueAction(run, 'slide'), true);
  assert.equal(
    advance(run, () => queueAction(run, 'jump')),
    'caught'
  );
  assert.equal(run.action, '');
  move(run, 1);
  assert.equal(advance(run), 'caught');
  queueAction(run, 'slide');
  move(run, 1);
  assert.equal(advance(run), 'caught');
  assert.equal(run.moves, '10318');
  assert.equal(run.finished, true);
  assert.equal(queueAction(run, 'jump'), false);
  assert.equal(move(run, -1), false);
  assert.equal(step(run, 10000), undefined);
  assert.equal(evaluateTurn(initial, run.moves).lives, 3);
});

test('a slow frame cannot swallow a gate, and losing the last life stops the course', () => {
  const run = newRun({ ...initial, lives: 1 });
  assert.equal(queueAction(run, 'skip'), false);
  assert.equal(queueAction(newRun({ ...initial, game: 'rush' }), 'slide'), false);
  move(run, -1);
  step(run, 5000);
  assert.equal(run.progress, 125 / sprintMs(0));
  assert.equal(run.moves, '');
  for (let ms = 125; ms < sprintMs(0); ms += 125) step(run, 125);
  assert.equal(run.moves, '0');
  assert.equal(run.finished, true);
  assert.equal(evaluateTurn(run.turn, run.moves).done, true);
});

test('seeded courses can be cleared with the visible controls through the last round', () => {
  let seed = 1524;
  const pick = (max) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * max);
  };
  for (let sample = 0; sample < 32; sample++) {
    let turn = initial;
    for (let round = 0; round < rounds; round++) {
      const board = boardFor('sprint', round, pick);
      turn = { ...turn, round, board };
      const run = newRun(turn);
      for (const hazard of board) {
        if (hazard === '3' || hazard === '4') queueAction(run, hazard === '3' ? 'jump' : 'slide');
        else if (run.lane !== Number(hazard)) assert.ok(move(run, Number(hazard) - run.lane));
        assert.equal(advance(run), 'caught');
      }
      assert.equal(run.finished, true);
      turn = { ...turn, ...evaluateTurn(turn, run.moves) };
      assert.equal(turn.lives, 3);
      assert.equal(turn.done, round + 1 === rounds);
      assert.ok(turn.minimumMs <= sprintMs(round) * board.length);
    }
  }
});
