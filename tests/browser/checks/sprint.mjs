import assert from 'node:assert/strict';
import { rounds, sprintLength } from '../../../packages/contracts/src/arcade.ts';
import { checkView } from './arcade.mjs';

const keys = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', slide: 'ArrowDown' };
const delta = { left: [-48, 0], right: [48, 0], jump: [0, -48], slide: [0, 48] };
const lanes = ['left', 'middle', 'right'];

async function swipe(cdp, canvas, direction) {
  const box = await canvas.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const [dx, dy] = delta[direction];
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [{ x, y }]);
  await touch('touchMove', [{ x: x + dx, y: y + dy }]);
  await touch('touchEnd', []);
}

// Follow the HUD as a player would. Never read the hidden course or inject moves.
export async function checkSprint(page, full = false, mode = 'practice') {
  const game = page.locator('[data-arcade]');
  const stage = game.locator('.arc-stage');
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  const activate = (button) => (touch ? button.tap() : button.press('Enter'));
  const { width, height } = page.viewportSize();
  const cdp = touch && height > width ? await page.context().newCDPSession(page) : null;
  let gates = 0,
    score = 0;
  try {
    await activate(game.locator('[data-pick=sprint]'));
    await activate(game.locator('[value=' + mode + ']'));
    for (let round = 0; round < (full ? rounds : 1); round++) {
      await stage.locator('canvas').waitFor();
      await checkView(game);
      const quit = game.locator('[data-quit]');
      const duringRun = await quit.boundingBox();
      const count = sprintLength(round);
      for (let gate = 1; gate <= count; gate++) {
        await stage
          .locator('[data-gate]')
          .filter({ hasText: `${gate} / ${count}` })
          .waitFor();
        const prompt = await stage.locator('[data-next]').textContent();
        const lane = await stage.getAttribute('data-lane');
        gates++;
        if (lane === prompt) continue;
        const step = lanes.indexOf(prompt) - lanes.indexOf(lane);
        const steer = lanes.includes(prompt);
        const input = steer ? (step > 0 ? 'right' : 'left') : prompt;
        const control = stage.locator(
          steer ? `[data-steer="${step}"]` : `[data-action="${input}"]`
        );
        assert.ok(await control.evaluate((el) => el.classList.contains('suggested')), input);
        if (cdp) await swipe(cdp, stage.locator('canvas'), input);
        else if (touch) await control.tap();
        else await page.keyboard.press(keys[input]);
        if (steer) assert.equal(await stage.getAttribute('data-lane'), prompt);
        else assert.equal(await control.getAttribute('aria-pressed'), 'true');
      }
      const next = stage.locator('.arc-result button:focus');
      await next.waitFor();
      const afterRun = await quit.boundingBox();
      assert.ok(Math.abs(duringRun.y - afterRun.y) < 2, 'End run moved when the result appeared');
      const points = Number((await game.locator('[data-score]').textContent()).replaceAll(',', ''));
      assert.ok(points > score);
      score = points;
      assert.equal(await game.locator('[data-lives]').textContent(), '3');
      assert.equal(await next.innerText(), round + 1 === rounds ? 'Back to arcade' : 'Next round');
      if (full) await page.keyboard.press('Enter');
      else await activate(quit);
    }
    await game.locator('[data-lobby]:visible').waitFor();
    return { gates, score, controls: cdp ? 'swipe' : touch ? 'buttons' : 'keyboard' };
  } finally {
    await cdp?.detach();
  }
}
