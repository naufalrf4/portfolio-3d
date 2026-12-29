import assert from 'node:assert/strict';
import {
  evaluateTurn,
  flip,
  gateMs,
  rounds,
  solved,
} from '../../../packages/contracts/src/arcade.ts';

// Use the visible lamps only. A switch pressed twice cancels itself.
function solution(board) {
  for (let mask = 1; mask < 512; mask++) {
    const moves = [];
    let trial = board;
    for (let i = 0; i < 9; i++)
      if (mask & (1 << i)) {
        trial = flip(trial, i);
        moves.push(i);
      }
    if (trial === solved) return moves;
  }
  assert.fail('Unsolvable Circuit board: ' + board);
}

// Bounding boxes alone miss controls covered by the sticky reader toolbar.
export async function checkView(game) {
  const clipped = await game.evaluate((root) => {
    const issues = [];
    if (
      root.scrollWidth > root.clientWidth + 1 ||
      document.documentElement.scrollWidth > innerWidth + 1
    )
      issues.push('horizontal overflow');
    for (const el of root.querySelectorAll(
      '[data-quit], .arc-score, .grid-call, .rush-goal, .rush-track, .arc-stage button'
    )) {
      const { left, top, width, height } = el.getBoundingClientRect();
      if (!height) continue;
      const id = el.className || el.textContent.trim();
      // Use the layout size before the brief press feedback scales a button.
      if (el.matches('button') && Math.min(el.offsetWidth, el.offsetHeight) < 44)
        issues.push('small target ' + id);
      for (const y of [top + 3, top + height - 3])
        if (!el.contains(document.elementFromPoint(left + width / 2, y))) {
          issues.push(id + ' hidden at y=' + Math.round(y));
          break;
        }
    }
    return issues;
  });
  assert.deepEqual(
    clipped,
    [],
    (await game.getAttribute('data-game')) + ' visible controls: ' + clipped.join(', ')
  );
}

async function watch(stage, length) {
  // Polling across Playwright calls can miss a short flash on a busy GPU.
  const notes = await stage.evaluate(
    (host) =>
      new Promise((resolve) => {
        const visible = [];
        const observe = () => {
          const lit = host.querySelector('.arc-pads button.lit');
          if (
            lit &&
            host.querySelector('.grid-call span').textContent.startsWith(visible.length + 1 + ' / ')
          )
            visible.push(Number(lit.textContent) - 1);
          if (host.dataset.state === 'playing') done();
        };
        const listener = new MutationObserver(observe);
        function done() {
          listener.disconnect();
          clearTimeout(timer);
          resolve(visible);
        }
        const timer = setTimeout(done, 6000);
        listener.observe(host, {
          subtree: true,
          attributes: true,
          attributeFilter: ['class', 'data-state'],
        });
        observe();
      })
  );
  assert.equal(notes.length, length);
  assert.match(await stage.locator('.grid-call strong').textContent(), /your turn/i);
  return notes;
}

// terminals.mjs leaves the second Rush round paused and exits via the computer.
// The direct practice suite continues through a failed round, retry and all puzzles.
export default async function arcade(page, full = false) {
  const game = page.locator('[data-arcade]');
  const stage = game.locator('.arc-stage');
  const name = game.locator('#arc-name');
  const practice = game.locator('[value=practice]');
  const quit = game.locator('[data-quit]');
  const result = game.locator('.arc-result button');
  const pause = game.locator('[data-run]');
  const pads = stage.locator('.arc-pads button');
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  const press = (button) => (touch ? button.tap() : button.press('Enter'));
  const key = (i) => (touch ? pads.nth(i).tap() : page.keyboard.press(String(i + 1)));
  const state = () => stage.getAttribute('data-state');
  const score = async (points, lives) => {
    assert.equal(await game.locator('[data-score]').textContent(), points.toLocaleString('en-US'));
    assert.equal(await game.locator('[data-lives]').textContent(), String(lives));
  };
  const select = async (id) => {
    await press(game.locator('[data-pick=' + id + ']'));
    assert.equal(
      await game.locator('[data-pick][aria-pressed=true]').getAttribute('data-pick'),
      id
    );
    await press(practice);
    await game.locator('[data-match]:visible').waitFor();
    await score(0, 3);
  };

  await game
    .locator('[data-leaders]')
    .filter({ hasText: /offline practice/i })
    .waitFor();
  assert.equal(await game.locator('[value=ranked]').isVisible(), false);
  assert.equal(await game.locator('[data-pick]').count(), 3);
  if (!touch) {
    await game.locator('[data-pick=rush]').focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('data-pick'), 'echo');
    await page.keyboard.press('Enter');
    assert.equal(await game.getAttribute('data-game'), 'echo');
  }
  await press(practice);
  assert(await name.evaluate((el) => el.validity.valueMissing));
  await name.fill('Admin');
  await press(practice);
  assert.match(await game.locator('#arc-status').textContent(), /different name/i);
  assert(await game.locator('[data-match]').isHidden());
  await name.fill('Test  Pilot');

  await select('rush');
  assert.equal(await name.inputValue(), 'Test Pilot');
  const toggle = () => (touch ? pause.tap() : page.keyboard.press('Space'));
  await toggle();
  assert.equal(await state(), 'paused');
  assert.equal(await pause.textContent(), 'Resume');
  assert.equal(await stage.locator('[data-steer]:disabled').count(), 2);
  if (full) await page.waitForTimeout(gateMs(0) + 60);
  await checkView(game);
  const next = stage.locator('[data-next]');
  assert.equal(await next.textContent(), 'middle');
  await toggle();
  const steer = (direction) =>
    touch
      ? stage.locator('[data-steer="' + direction + '"]').tap()
      : page.keyboard.press(direction === 1 ? 'ArrowRight' : 'ArrowLeft');
  await next.filter({ hasText: /left|right/ }).waitFor();
  const side = await next.textContent();
  const direction = side === 'left' ? -1 : 1;
  await steer(direction);
  assert.equal(await stage.getAttribute('data-lane'), side);
  await next.filter({ hasText: /middle/ }).waitFor();
  await steer(-direction);
  await result.waitFor();
  await score(600, 3);
  await press(result);
  await toggle();
  assert.equal(await state(), 'paused');
  if (!full) return { touch, paused: true };

  await press(quit);
  assert.equal(await stage.locator('canvas').count(), 0);
  await select('echo');
  await checkView(game);
  assert.equal(await stage.locator('.arc-pads').getAttribute('aria-disabled'), 'true');
  // Locator.tap waits for aria-disabled to clear. A raw tap here must be
  // ignored by the game while it is still demonstrating the sequence.
  if (touch) {
    const firstPad = await pads.first().boundingBox();
    await page.touchscreen.tap(firstPad.x + firstPad.width / 2, firstPad.y + firstPad.height / 2);
  } else await key(0);
  const first = await watch(stage, 3);
  first[0] = (first[0] + 1) % 9;
  for (const i of first) await key(i);
  await result.waitFor();
  await score(0, 2);
  await press(result);
  for (const i of await watch(stage, 4)) await key(i);
  await result.waitFor();
  await score(600, 2);
  await press(quit);
  await select('echo');
  assert.equal(await state(), 'watching');
  await press(quit);

  await select('circuit');
  await checkView(game);
  let points = 0;
  const lengths = [];
  for (let round = 0; round < rounds; round++) {
    const board = await pads.evaluateAll((els) =>
      els.map((el) => (el.getAttribute('aria-pressed') === 'true' ? '1' : '0')).join('')
    );
    const moves = solution(board);
    const expected = evaluateTurn(
      { game: 'circuit', round, board, score: points, lives: 3, streak: 0 },
      moves.join('')
    );
    assert.ok(expected && expected.score > points);
    lengths.push(moves.length);
    for (const i of moves) await key(i);
    await result.waitFor();
    points = expected.score;
    await score(points, 3);
    if (round + 1 < rounds) await press(result);
  }
  assert.match(await stage.locator('[role=status]').textContent(), /practice only.*not saved/i);
  await press(result);
  assert(await game.locator('[data-lobby]').isVisible());
  assert.equal(await game.locator('[data-leaders] li').count(), 0);
  assert.equal(await name.inputValue(), 'Test Pilot');
  return { touch, rush: 600, echo: 600, circuit: points, moves: lengths };
}
