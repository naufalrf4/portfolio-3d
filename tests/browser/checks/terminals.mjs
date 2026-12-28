import assert from 'node:assert/strict';
import { load } from '../browser.mjs';

// These signs are Three.js sprites, so we need real touch coordinates. The
// three targets must all fit the first view on a 390 × 844 phone.
export default async function terminals(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await load(page);
  await page.locator('.inspect').tap();
  await page.locator('.enter-computer').tap();
  const room = page.locator('#world.in-computer:not([inert])');
  await room.waitFor();
  const opened = [];
  for (const [x, y, path] of [
    [65, 320, '/playground/knot'],
    [194, 280, '/publications'],
    [320, 320, '/chat'],
  ]) {
    await page.touchscreen.tap(x, y);
    await page.locator('#panel:visible').waitFor();
    assert.equal(new URL(page.url()).pathname, path);
    opened.push(path);
    const frames = await page.locator('#world canvas').getAttribute('data-frames');
    await page.locator('.reader-toolbar [data-resume]').tap();
    await room.waitFor();
    await page.waitForFunction(
      (before) => Number(document.querySelector('#world canvas').dataset.frames) > before,
      Number(frames)
    );
  }
  return opened;
}
