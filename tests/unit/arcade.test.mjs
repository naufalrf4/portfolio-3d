import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardFor, evaluateTurn, gateMs, rounds } from '../../packages/contracts/src/arcade.ts';
import { move, newRun, step } from '../../src/features/play/arcade-lanes.js';
import { mountRace } from '../../src/features/play/arcade-run.js';
import { mountGrid } from '../../src/features/play/grid.js';

const initial = { game: 'rush', board: '101', round: 0, lives: 3, score: 0, streak: 0 };

function cross(run) {
  const ms = gateMs(run.turn.round);
  for (let elapsed = 0; elapsed < ms - 1; elapsed += 100)
    assert.equal(step(run, Math.min(100, ms - 1 - elapsed)), undefined);
  return step(run, 1);
}

test('all sectors offer a reachable pickup on every gate and preserve the server streak', () => {
  for (const side of [0, 1]) {
    for (const alternate of [0, 1]) {
      let turn = initial;
      for (let i = 0; i < rounds; i++) {
        const choices = [side, alternate];
        const board = boardFor('rush', i, () => choices.shift());
        turn = { ...turn, board };
        const run = newRun(turn);
        assert.equal(run.lane, 1);
        if (i === 0) assert.equal(board[0], '1');
        for (const cube of board) {
          const direction = Number(cube) - run.lane;
          if (direction) assert.ok(move(run, direction));
          assert.equal(cross(run), 'caught');
        }
        assert.deepEqual(run.moves, board);
        assert.equal(run.finished, true);
        const result = evaluateTurn(turn, run.moves);
        assert.equal(result.lives, initial.lives);
        assert.equal(result.done, i === rounds - 1);
        turn = { ...turn, ...result };
      }
      assert.equal(turn.score, 9000);
    }
  }
});

test('lane submissions stop on the exact gate that spent the last life', () => {
  for (let lives = 1; lives <= initial.lives; lives++) {
    for (let sample = 0; sample < 27; sample++) {
      const turn = Object.freeze({ ...initial, lives });
      const run = newRun(turn);
      const moves = sample.toString(3).padStart(3, '0');
      let hull = lives;
      for (const digit of moves) {
        while (run.lane !== Number(digit))
          assert.ok(move(run, Math.sign(Number(digit) - run.lane)));
        const caught = digit === turn.board[run.moves.length];
        assert.equal(cross(run), caught ? 'caught' : 'hit');
        if (!caught) hull--;
        assert.equal(run.finished, !hull || run.moves.length === 3);
        if (run.finished) break;
      }
      assert.equal(evaluateTurn(turn, run.moves).lives, hull);
      assert.equal(run.moves, moves.slice(0, run.moves.length));
      const submitted = run.moves;
      assert.equal(step(run, 5000), undefined);
      assert.equal(move(run, run.lane === 2 ? -1 : 1), false);
      assert.equal(run.moves, submitted);
    }
  }
});

test('irregular frames preserve gate timing and a last-moment lane change counts', () => {
  const run = newRun({ ...initial, board: '012', round: 3 });
  for (const elapsed of [NaN, Infinity, 0, -1]) assert.equal(step(run, elapsed), undefined);
  assert.equal(run.progress, 0);
  assert.equal(step(run, 10000), undefined);
  assert.equal(run.moves, '');
  assert.equal(run.progress, 125 / gateMs(3));
  for (let left = gateMs(3) - 125 - 20; left > 0; left -= 100)
    assert.equal(step(run, Math.min(100, left)), undefined);
  assert.equal(move(run, -1), true);
  assert.equal(move(run, -1), false);
  assert.equal(step(run, 32), 'caught');
  assert.ok(Math.abs(run.progress - 12 / gateMs(3)) < 1e-9);
  assert.equal(run.moves, '0');
  assert.equal(move(run, 1), true);
  assert.equal(move(run, 1), true);
  assert.equal(move(run, 1), false);
  assert.equal(move(run, -2), false);
});

test('abandoned launches leave the host alone and unsupported canvas restores readable controls', () => {
  const host = {
    dataset: {},
    innerHTML: '',
    querySelector: () => ({ getContext: () => null }),
  };
  const submitted = () => assert.fail('An unavailable game cannot submit');
  mountRace(host, initial, AbortSignal.abort(), null, submitted);
  mountGrid(host, { ...initial, game: 'echo' }, AbortSignal.abort(), null, submitted);
  assert.equal(host.innerHTML, '');
  mountRace(host, initial, new AbortController().signal, null, submitted);
  assert.equal(host.dataset.state, 'unavailable');
  assert.match(host.innerHTML, /role="status".*Canvas/);
  assert.doesNotMatch(host.innerHTML, /<button/);
});
