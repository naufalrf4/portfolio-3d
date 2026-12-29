import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { briefings, voicePath } from '../../../src/features/audio/lines.js';
import { pilots } from '../../../src/shared/pilots.js';
import { load, origin } from '../browser.mjs';

async function checkPilotAudio(page) {
  // Simulate a browser denying only the initial autoplay request. All later
  // calls use the real player and trusted keyboard input.
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      HTMLMediaElement.prototype.play = play;
      window.menuTried = true;
      return Promise.reject(new DOMException('Gesture needed', 'NotAllowedError'));
    };
  });
  await load(page);
  assert(await page.evaluate(() => window.menuTried && document.querySelector('audio').paused));
  const track = await page.locator('aside audio').elementHandle();
  const press = (s) => page.locator(s).press('Enter');
  const take = async (pilot, clip, action) => {
    const path = '/assets/audio/voice/' + pilot.toLowerCase() + '/' + clip + '.mp3';
    const request = page.waitForResponse((r) => new URL(r.url()).pathname === path && r.ok());
    await action();
    await request;
    await page.waitForFunction(
      ({ pilot, clip }) => {
        const call = document.querySelector('#operator');
        return (
          !call.hidden &&
          call.dataset.clip === clip &&
          call.querySelector('strong').textContent === pilot
        );
      },
      { pilot, clip }
    );
  };
  for (const pilot of ['Byte', 'Fuse', 'Relay', 'Echo', 'Prism', 'Nau'])
    await take(pilot, 'hello', () => press('.next'));
  await page.waitForFunction(
    (a) => !a.paused && a.loop && a.currentTime > 0 && a.volume < 0.11,
    track
  );
  const start = await track.evaluate((a) => a.currentTime);
  await press('.enter');
  await take('Nau', 'about', () => press('#begin'));
  for (const location of ['services', 'guestbook'])
    await take('Nau', location, () => press('.travel-actions [data-command=fly]'));
  await page.waitForFunction(
    ({ a, start }) => a.isConnected && a.currentTime > start && a.volume < 0.11,
    { a: track, start }
  );
  const visibility = (hidden) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await visibility(true);
  assert(await track.evaluate((a) => a.paused));
  await visibility(false);
  await page.waitForFunction((a) => !a.paused && Math.abs(a.volume - 0.35) < 0.001, track);
  await press('#toggle');
  for (const location of ['work', 'contact', 'meeting', 'assistant', 'achievements'])
    await take('Nau', location, () => press('.travel-actions [data-command=fly]'));
  await press('.position-hud [data-command=reset]');
  await take('Nau', 'computer', () => press('.scene-tools [data-command=computer]'));
  assert.equal(await page.locator('.place').textContent(), 'Studio computer');
  assert(await track.evaluate((a) => a.paused), 'Travel restarted the paused soundtrack');
  await track.dispose();
}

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
  assert.equal(await page.locator('[data-game-audio][aria-pressed=true]').count(), 0);
  await toggle.press('Enter');
  await page.waitForFunction(() => window.voiceStarted);
  assert.equal(await page.locator('[data-game-audio][aria-pressed=true]').count(), 2);
  await page.locator('#help-close').press('Enter');
  const clips = (
    await readdir(new URL('../../../public/assets/audio/', import.meta.url), { recursive: true })
  ).filter((file) => file.endsWith('.mp3') && file !== 'overpass-fm.mp3');
  assert.equal(clips.filter((file) => file.startsWith('fx/')).length, 24);
  assert(clips.includes('fx/skid.mp3'), 'Missing slide effect');
  const lines = ['hello', ...Object.values(briefings).map(({ clip }) => clip)];
  const voices = pilots.flatMap((pilot) =>
    lines.map((line) => voicePath(pilot, line).slice('audio/'.length))
  );
  assert.equal(voices.length, 90);
  assert.deepEqual(clips.filter((file) => file.startsWith('voice/')).sort(), voices.sort());
  await page.evaluate(async (files) => {
    const context = new OfflineAudioContext(1, 1, 44100);
    for (const file of files) {
      const response = await fetch('/assets/audio/' + file);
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
  assert(await page.locator('#deck input').evaluate((el) => el === document.activeElement));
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
  await checkPilotAudio(page);
  return {
    knotKeyboard: true,
    knotDrag: true,
    knotFallback: true,
    radioPersisted: true,
    pilotAudio: true,
    gameClips,
  };
}
