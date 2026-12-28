import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { origin } from '../browser.mjs';

async function checkGameAudio(page) {
  assert.deepEqual(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').filter((entry) => entry.name.endsWith('.mp3'))
    ),
    [],
    'Sound must not download before activation'
  );
  await page.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      window.voiceStarted = this.context.state === 'running' && this.buffer.duration > 0;
      AudioBufferSourceNode.prototype.start = start;
    };
  });
  const toggle = page.locator('#controls [data-game-audio]');
  await page.locator('#help').press('Enter');
  await toggle.press('Enter');
  await page.waitForFunction(() => window.voiceStarted);
  assert.equal(await page.locator('[data-game-audio][aria-pressed=true]').count(), 2);
  await toggle.press('Enter');
  assert.equal(await page.locator('[data-game-audio][aria-pressed=true]').count(), 0);
  await page.locator('#help-close').press('Enter');
  const clips = await readdir(new URL('../../../public/assets/sounds/', import.meta.url));
  assert.equal(clips.length, 12);
  await page.evaluate(async (files) => {
    const context = new OfflineAudioContext(1, 1, 44100);
    for (const file of files) {
      const response = await fetch('/assets/sounds/' + file);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (!buffer.getChannelData(0).some((sample) => Math.abs(sample) > 0.02))
        throw new Error('Silent clip ' + file);
    }
  }, clips);
  return clips.length;
}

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
  const gameClips = await checkGameAudio(page);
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
  return {
    knotKeyboard: true,
    knotDrag: true,
    knotFallback: true,
    radioPersisted: true,
    gameClips,
  };
}
