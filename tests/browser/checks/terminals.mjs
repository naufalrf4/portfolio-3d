import assert from 'node:assert/strict';
import { load } from '../browser.mjs';
import arcade from './arcade.mjs';

// These signs are Three.js sprites, so we need real touch coordinates. The
// three targets must all fit the first view on a 390 × 844 phone.
export default async function terminals(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await load(page);
  await page.locator('.inspect').tap();
  const room = page.locator('#world.in-computer:not([inert])');
  await room.waitFor();
  assert.equal(await room.locator('canvas[data-area]').getAttribute('data-area'), 'Computer');
  assert.equal(await room.locator('.place').textContent(), 'Studio computer');
  const opened = [];
  for (const [x, y, path] of [
    [65, 320, '/publications'],
    [194, 280, '/playground'],
    [320, 320, '/chat'],
  ]) {
    await page.evaluate(() => {
      window.terminalClick = null;
      document.addEventListener(
        'click',
        (e) => {
          window.terminalClick = e.target === document.querySelector('#world canvas');
        },
        { capture: true, once: true }
      );
    });
    await page.touchscreen.tap(x, y);
    await page.locator('#panel:visible').waitFor();
    assert.equal(
      await page.evaluate(() => window.terminalClick),
      true,
      'Tap reached the new reader'
    );
    assert.equal(new URL(page.url()).pathname, path);
    if (path === '/playground') {
      const result = await arcade(page);
      assert.ok(result.touch && result.paused);
    }
    opened.push(path);
    const frames = await page.locator('#world canvas').getAttribute('data-frames');
    await page.locator('.reader-toolbar [data-resume]').tap();
    await room.waitFor();
    await page.waitForFunction(
      (before) => Number(document.querySelector('#world canvas').dataset.frames) > before,
      Number(frames)
    );
  }
  await room.locator('.map-toggle').tap();
  await room.locator('#map:visible').waitFor();
  assert.equal(await room.locator('.transport').isVisible(), false);
  assert.match(await room.locator('.destinations [aria-pressed=true]').textContent(), /Studio/);
  await room.locator('.map-toggle').tap();
  await room.locator('.travel-actions [data-command=fly]').tap();
  await page.locator('#world:not(.in-computer) canvas[data-area=Studio]').waitFor();
  // Hide before the first frame of the portal, then return after the watchdog.
  await page.keyboard.press('Home');
  await page.locator('.scene-tools [data-command=computer]').waitFor();
  await page.evaluate(() => {
    document.querySelector('.scene-tools [data-command=computer]').click();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await room.locator('canvas[data-area=Computer]:not([data-shot])').waitFor();
  await room.locator('.travel-actions [data-command=fly]').tap();
  await page.locator('#world:not(.in-computer) canvas[data-area=Studio]').waitFor();
  return opened;
}
