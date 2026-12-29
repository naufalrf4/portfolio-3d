import assert from 'node:assert/strict';
import { localContext, origin } from '../browser.mjs';

export default async function firstVisit(browser) {
  const issues = [];
  const results = [];
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    const context = await localContext(browser, width, height, issues, {
      storageState: { cookies: [], origins: [] },
      reducedMotion: width < 800 ? 'reduce' : 'no-preference',
    });
    try {
      const page = await context.newPage();
      const modal = page.locator('#tour');
      const perform = async (selector) => {
        const control = page.locator(selector);
        if (width < 800) await control.tap();
        else await control.press('Enter');
      };
      const step = async (number) => {
        await page.locator('#tour[open][data-step="' + number + '"]').waitFor();
        const slide = modal.locator('[data-tour-slide]:visible');
        assert.equal(await slide.count(), 1);
        const copy = await slide.innerText();
        if (number === 1) assert.match(copy, /(?:arrows|pilot) to switch/);
        if (number === 2) {
          assert.match(copy, /(?:M|Map) to find/);
          if (width >= 800) assert.match(copy, /press Enter/);
        }
        assert(
          await modal.evaluate((dialog) => {
            const controls = dialog.querySelectorAll('button:not([hidden])');
            return (
              dialog.contains(document.activeElement) &&
              dialog.scrollWidth <= dialog.clientWidth + 1 &&
              dialog.scrollHeight <= dialog.clientHeight + 1 &&
              [...controls].every((button) => {
                const r = button.getBoundingClientRect();
                return (
                  button.offsetWidth >= 44 &&
                  button.offsetHeight >= 44 &&
                  r.left >= 0 &&
                  r.right <= innerWidth &&
                  r.top >= 0 &&
                  r.bottom <= innerHeight
                );
              })
            );
          }),
          'Tour needs visible controls and contained focus on step ' + number
        );
      };
      await page.goto(origin + '/about');
      await page.locator('#panel:not([hidden]) h1').waitFor();
      assert.equal(await modal.isVisible(), false);
      await page.goto(origin + '/');
      await page.evaluate(() => document.fonts.ready);
      await step(1);
      const startPilot = await page.locator('#world').getAttribute('data-pilot');
      await perform('[data-tour-next]');
      await step(2);
      await page.waitForFunction(() => {
        const audio = document.querySelector('aside audio');
        return !audio.paused && audio.currentTime > 0;
      });
      await perform('[data-tour-music]');
      assert.equal(await modal.locator('[data-tour-music]').getAttribute('aria-pressed'), 'false');
      await perform('[data-tour-back]');
      await step(1);
      if (width < 800) await perform('[data-tour-next]');
      else await page.keyboard.press('ArrowRight');
      await step(2);
      assert.equal(await page.locator('#world').getAttribute('data-pilot'), startPilot);
      assert(await page.locator('aside audio').evaluate((el) => el.paused || el.muted));
      await perform('[data-tour-music]');
      await perform('[data-tour-next]');
      await step(3);
      assert.match(
        await modal.locator('[data-tour-slide]:visible').innerText(),
        /enter computer[\s\S]*play[\s\S]*nickname[\s\S]*practice/i
      );
      await perform('[data-tour-next]');
      await modal.waitFor({ state: 'hidden' });
      assert.equal(await page.evaluate(() => localStorage.getItem('nau:tour:v1')), 'done');
      assert(
        await page.evaluate(() =>
          document.activeElement.matches('.roles button[aria-pressed="true"]')
        )
      );
      await page.reload();
      await page.locator('#world.live canvas[data-frames]').waitFor();
      assert.equal(await modal.isVisible(), false);
      await perform('#help');
      await perform('#replay-tour');
      await step(1);
      if (width < 800) await perform('[data-tour-skip]');
      else await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'hidden' });
      assert.equal(await page.evaluate(() => document.activeElement.id), 'help');
      results.push({ width, height, steps: 3, replay: true });
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(issues, []);
  return results;
}
