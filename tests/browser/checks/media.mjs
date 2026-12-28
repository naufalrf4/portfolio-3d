import assert from 'node:assert/strict';
import { origin } from '../browser.mjs';

// Verify visible interaction, not just the existence of a WebGL context.
// The media itself remains in its original local asset during the whole run.
export default async function media(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(origin + '/playground/knot');
  const knot = page.locator('.scene.ready canvas');
  await knot.waitFor();
  await knot.scrollIntoViewIfNeeded();
  await knot.focus();
  const frame = () => knot.screenshot({ scale: 'css' });
  const initial = await frame();
  await knot.press('ArrowRight');
  const turned = await frame();
  assert(!turned.equals(initial), 'Arrow key produced no visible knot rotation');
  const box = await knot.boundingBox();
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.52);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.31, { steps: 8 });
  await page.mouse.up();
  assert(!(await frame()).equals(turned), 'Drag produced no visible knot rotation');
  await knot.evaluate((c) =>
    c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  );
  await page.locator('.scene:not(.ready) .fallback').waitFor();
  const track = await page.locator('aside audio').elementHandle();
  assert(await track.evaluate((a) => a.paused && a.currentTime === 0 && !a.autoplay));
  const press = (s) => page.locator(s).press('Enter');
  await press('#expand');
  await press('#mute');
  await page.locator('#deck input[type=range]').fill('61');
  await press('#toggle');
  await page.waitForFunction(
    (a) => !a.paused && a.currentTime > 0 && a.muted && Math.abs(a.volume - 0.61) < 0.001,
    track
  );
  const start = await track.evaluate((a) => a.currentTime);
  await press('#nav a[data-path="/contact"]');
  await page.locator('#contact').waitFor();
  await page.waitForFunction(
    ({ a, start }) => a.isConnected && !a.paused && a.currentTime > start,
    { a: track, start }
  );
  assert(await page.locator('#deck').isHidden());
  await press('#toggle');
  await page.waitForFunction((a) => a.paused, track);
  await track.dispose();
  return { knotKeyboard: true, knotDrag: true, knotFallback: true, radioPersisted: true };
}
