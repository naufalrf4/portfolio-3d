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
  await page.locator('#world:not(.roaming) .scene-tools [data-command=computer]').waitFor();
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

async function checkArcade(page) {
  await page.locator('#nav a[data-path="/playground"]').press('Enter');
  const lobby = page.locator('[data-arcade]');
  const stage = lobby.locator('.arc-stage');
  const start = lobby.locator('[value=practice]');
  await lobby
    .locator('[data-leaders]')
    .filter({ hasText: /offline practice/i })
    .waitFor();
  await lobby.locator('#arc-name').fill('Test Pilot');
  // Refuse only the first track context and leave the next attempt untouched.
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind === '2d' && this.closest('.rush-track')) {
        HTMLCanvasElement.prototype.getContext = original;
        return null;
      }
      return original.call(this, kind, ...args);
    };
  });
  await start.press('Enter');
  assert.match(await stage.locator('[role=status]').innerText(), /cannot draw the course/i);
  assert.equal(await stage.locator('canvas, button').count(), 0);
  await lobby.locator('[data-quit]').press('Enter');
  await start.press('Enter');
  const track = stage.locator('canvas');
  await track.waitFor();
  assert(await track.evaluate((el) => el === document.activeElement));
  const frame = () => track.screenshot({ scale: 'css' });
  const initial = await frame();
  await page.keyboard.press('ArrowRight');
  assert.equal(await stage.getAttribute('data-lane'), 'right');
  const turned = await frame();
  assert(!turned.equals(initial), 'No visible cockpit response to a lane key');
  const box = await track.boundingBox();
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.58);
  assert.equal(await stage.getAttribute('data-lane'), 'middle');
  assert(!(await frame()).equals(turned), 'No visible cockpit response to a pointer');
  await page.keyboard.press('Space');
  assert.equal(await stage.getAttribute('data-state'), 'paused');
  await lobby.locator('[data-quit]').click();
  assert.equal(await track.count(), 0);
}

export default async function media(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(origin + '/playground');
  await page
    .locator('[data-leaders]')
    .filter({ hasText: /offline practice/i })
    .waitFor();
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
  await checkArcade(page);
  await checkPilotAudio(page);
  return {
    arcadeKeyboard: true,
    arcadePointer: true,
    arcadeFallback: true,
    radioPersisted: true,
    pilotAudio: true,
    gameClips,
  };
}
