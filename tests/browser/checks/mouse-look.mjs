import assert from 'node:assert/strict';
import { load } from '../browser.mjs';

// Drive the real mouse, including the trip from Start to About. A hidden
// cursor alone is insufficient: the camera must turn without a mouse button.
export default async function mouseLook(page, blocked = false) {
  if (blocked)
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.requestPointerLock = () =>
        Promise.reject(new DOMException('Denied', 'NotAllowedError'));
    });
  await load(page);
  const canvas = page.locator('#world canvas');
  const yaw = async () => Number(await canvas.getAttribute('data-yaw'));
  const active = async () => {
    await page.locator('#world.roaming.aiming canvas:focus').waitFor();
    assert.equal(await canvas.evaluate((el) => getComputedStyle(el).cursor), 'none');
    if (blocked) assert.ok(await page.evaluate(() => !document.pointerLockElement));
  };
  const free = async () => {
    await page.locator('#world.free-cursor').waitFor();
    await page.waitForFunction(() => !document.pointerLockElement);
    assert.notEqual(await canvas.evaluate((el) => getComputedStyle(el).cursor), 'none');
  };
  const look = async (x, y) => {
    const before = await yaw();
    await page.mouse.move(x, y, { steps: 8 });
    await page.waitForFunction(
      (previous) =>
        Math.abs(Number(document.querySelector('#world canvas').dataset.yaw) - previous) > 0.25,
      before,
      { timeout: 3500 }
    );
  };
  await free();
  await page.locator('.enter').click();
  await page.locator('#begin').click();
  await active();
  await page.locator('#world.autowalk').waitFor();
  await look(730, 480);
  const heading = await yaw();
  assert.ok(Math.abs(heading) < 40, 'Recenter movement turned the camera');
  await page.locator('#world:not(.autowalk) canvas[data-area="About"]').waitFor();
  assert.equal(await yaw(), heading, 'Automatic travel replaced a manual camera angle');
  for (const [key, panel] of [
    ['m', '#map'],
    ['g', '#guide'],
  ]) {
    await page.keyboard.press(key);
    await page.locator(panel).waitFor();
    await free();
    await page.keyboard.press(key);
    await active();
    await look(key === 'm' ? 670 : 705, 460);
  }
  await page.keyboard.press('e');
  await page.locator('#panel[data-route="/about"]:visible').waitFor();
  await free();
  await page.locator('.reader-toolbar [data-resume]').click();
  await active();
  await look(680, 400);
  await page.keyboard.press('Escape');
  await free();
  const paused = await yaw();
  await page.mouse.move(760, 400);
  assert.equal(await yaw(), paused);
  await page.locator('#help').click();
  await page.locator('#help-close').click();
  await free();
  await page.keyboard.press('l');
  await active();
  await look(640, 430);
  await page.keyboard.press('Tab');
  await free();
  assert.ok(
    await page.evaluate(() => document.activeElement !== document.querySelector('#world canvas'))
  );
  await page.keyboard.press('Home');
  await page.locator('#world:not(.roaming) .enter').waitFor();
  await free();
}
