// Run after starting the loopback preview, using browser.mjs's Playwright setup.
// Pass --capture to refresh the two PNGs and the desktop clip (requires ffmpeg).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkSession, launch, load, localContext } from './browser.mjs';

const capture = process.argv.includes('--capture');
const out = process.env.CAPTURE_DIR || join(tmpdir(), 'nau-crossing-evidence');
const scratch = await mkdtemp(join(tmpdir(), 'nau-crossing-'));

// Chromium timestamps account for the different render rates on test machines.
// Recording is independent of the game clock and never pauses its simulation.
async function record(cdp) {
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({ image: Buffer.from(data, 'base64'), time: metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, everyNthFrame: 1 });
  return async (apex) => {
    await cdp.send('Page.stopScreencast');
    assert(frames.length > 20, 'Too few rendered frames to illustrate the crossing');
    // Capture the displayed apex without issuing Page.captureScreenshot in
    // the middle of a screencast, which can stall Chromium under GPU load.
    const closest = frames.reduce((best, frame) =>
      Math.abs(frame.time - apex) < Math.abs(best.time - apex) ? frame : best
    );
    assert(Math.abs(closest.time - apex) < 0.22, 'No recorded frame near the jump apex');
    execFileSync(
      'ffmpeg',
      ['-v', 'error', '-y', '-i', 'pipe:0', '-frames:v', '1', 'jump-1440.png'],
      { cwd: scratch, input: closest.image }
    );
    const manifest = ['ffconcat version 1.0'];
    for (const [i, frame] of frames.entries()) {
      const name = i + '.jpg';
      await writeFile(join(scratch, name), frame.image);
      const seconds = frames[i + 1] ? frames[i + 1].time - frame.time : 1 / 30;
      manifest.push('file ' + name, 'duration ' + Math.max(0.001, seconds).toFixed(6));
    }
    await writeFile(join(scratch, 'clip.txt'), manifest.join('\n') + '\n');
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-f',
        'concat',
        '-i',
        'clip.txt',
        '-vf',
        'fps=30',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-threads',
        '3',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        'jump.mp4',
      ],
      { cwd: scratch }
    );
    return { frames: frames.length, seconds: +(frames.at(-1).time - frames[0].time).toFixed(2) };
  };
}

// Sample every displayed frame, including those between Playwright commands.
// Only the public HUD and diagnostic attributes are observed.
function traceFrames() {
  const canvas = document.querySelector('#world canvas');
  const guide = document.querySelector('#jump-guide');
  const notice = document.querySelector('.notice');
  const start = { ...canvas.dataset };
  const luminance = (color) => {
    const [r, g, b] = color
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map(Number)
      .map((value) => {
        const s = value / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  function contrast() {
    const bg = luminance(getComputedStyle(guide).backgroundColor);
    return Math.min(
      ...[...guide.querySelectorAll('b,small')].map((el) => {
        const fg = luminance(getComputedStyle(el).color);
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      })
    );
  }
  const trace = (window.crossingTrace = []);
  const sample = () => {
    const d = canvas.dataset;
    const [x, y, z] = d.position.split(',').map(Number);
    const box = guide.getBoundingClientRect();
    trace.push({
      time: (performance.timeOrigin + performance.now()) / 1000,
      x,
      y,
      z,
      area: d.area,
      leap: d.leap,
      landed: d.jumpsLanded - start.jumpsLanded,
      fall: d.fallPhase,
      street: d.streetVisible === 'true',
      respawns: d.respawns - start.respawns,
      power: d.power,
      transfer: d.transfer,
      sliding: d.sliding === 'true',
      bridge: d.bridge,
      walk: d.walk,
      ready: d.jumpReady === 'true',
      target: d.jumpTarget,
      contrast: !guide.hidden && guide.classList.contains('ready') ? contrast() : 0,
      notice: notice.hidden ? '' : notice.textContent,
      guide:
        !guide.hidden &&
        guide.classList.contains('ready') &&
        box.width > 0 &&
        box.height > 0 &&
        box.top >= 0 &&
        box.left >= 0 &&
        box.right <= innerWidth &&
        box.bottom <= innerHeight
          ? guide.innerText
          : '',
    });
  };
  sample();
  const observer = new MutationObserver(sample);
  observer.observe(canvas, { attributes: true, attributeFilter: ['data-frames'] });
  window.finishTrace = () => {
    observer.disconnect();
    return trace;
  };
}

async function controls(page, cdp, mobile, north = false) {
  const key = north ? 'w' : 's';
  if (!mobile)
    return {
      run: async () => {
        await page.keyboard.down('Shift');
        await page.keyboard.down(key);
      },
      jump: () => page.keyboard.press('Space'),
      slide: () => page.keyboard.press('c'),
      release: async () => {
        await page.keyboard.up(key);
        await page.keyboard.up('Shift');
      },
    };
  const target = async (selector, id, dy = 0) => {
    const box = await page.locator(selector).boundingBox();
    assert(box && box.width >= 44 && box.height >= 44, 'Unavailable touch target ' + selector);
    return { x: box.x + box.width * 0.5, y: box.y + box.height * (0.5 + dy), id };
  };
  const center = await target('#stick', 1);
  const full = await target('#stick', 1, north ? -0.42 : 0.42);
  const jump = await target('.jump', 2);
  const slide = await target('[data-command=slide]', 2);
  const touch = (type, ...touchPoints) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  return {
    run: async () => {
      await touch('touchStart', center);
      await touch('touchMove', full);
    },
    // A second simultaneous finger does not generate a compatibility click.
    // This would be missed by dispatching a JS click or a single isolated tap.
    jump: () => touch('touchStart', full, jump),
    slide: () => touch('touchStart', full, slide),
    release: async () => {
      await touch('touchEnd');
      await page.waitForFunction(
        () => !document.querySelector('#stick').style.getPropertyValue('--dy')
      );
    },
  };
}

// Start just inside the studio and brake towards the open doorway. Releasing
// both inputs must let the slide finish, then leave the player at rest.
async function slideFromStudio(page, cdp, mobile) {
  const input = await controls(page, cdp, mobile, true);
  await page.evaluate(traceFrames);
  await input.run();
  await page.waitForFunction(() => window.crossingTrace.at(-1).z < -0.6);
  await input.slide();
  await page.waitForFunction(() => window.crossingTrace.some((d) => d.sliding));
  await input.release();
  await page.waitForFunction(() => !window.crossingTrace.at(-1).sliding);
  await page.waitForTimeout(620);
  const frames = await page.evaluate(() => window.finishTrace());
  const slide = frames.filter((d) => d.sliding);
  assert(slide.length >= 3 && slide.at(-1).z < slide[0].z - 1, 'No sustained forward slide');
  assert(frames.every((d) => d.y === 0 && !d.power && !d.transfer && !d.walk && !d.respawns));
  const end = frames.at(-1);
  assert.equal(end.area, 'Studio');
  assert.equal(end.sliding, false);
  assert.equal(end.z, frames.at(-3).z, 'Movement persisted after releasing the controls');
  return { input: mobile ? 'two-finger' : 'Shift+W and C', frames: slide.length, stoppedAt: end.z };
}

function verify(frames, mobile) {
  assert(
    frames.every((d) => !d.power && !d.transfer && !d.walk && !d.bridge),
    'The crossing used a power or another route'
  );
  const ready = frames.find((d) => d.target === 'Contact' && d.ready && d.guide);
  assert(ready && ready.area === 'Work', 'Missing in-viewport landing guide');
  assert.match(ready.guide, /Contact\s*·\s*4 m/i);
  assert.match(ready.guide, mobile ? /Tap ↑ now/i : /Space · Jump now/i);
  assert(ready.contrast >= 4.5, 'Jump destination or action hidden against the ready background');
  const leap = frames.filter((d) => d.leap);
  assert(
    leap.length >= 3 &&
      leap.every((d) => d.leap === 'Contact' && d.area === 'Work' && !d.guide && !d.landed)
  );
  assert(
    leap.some((d) => d.z > -20 && d.z < -16 && d.y > 1.4),
    'No airborne crossing above open space'
  );
  const landed = frames.find((d) => d.landed);
  assert(landed && landed.area === 'Contact' && landed.landed === 1 && landed.y === 0);
  assert(
    landed.z >= -16 && landed.z < -12 && Math.abs(landed.x - 14) < 0.35,
    'Unexpected landing coordinates'
  );
  const air = frames.filter((d) => d.fall === 'freefall');
  const impacts = frames.filter((d) => d.fall === 'impact');
  assert(
    air.length > 2 && air.some((d) => d.y < -9 && d.street),
    'Street was not rendered on descent'
  );
  assert(
    air.every(
      (d, i) =>
        d.area === 'Contact' &&
        d.y >= -13 &&
        (!i || d.y <= air[i - 1].y) &&
        !d.notice.includes('Impact')
    )
  );
  assert(
    impacts.length && impacts.every((d) => d.street && d.y === -13 && !d.respawns),
    'Early impact or incorrect street height'
  );
  assert(
    impacts.some((d) => d.notice.includes('Impact')),
    'Missing impact cue on the street'
  );
  const back = frames.at(-1);
  assert.equal(back.area, 'Studio');
  assert.deepEqual([back.x, back.y, back.z, back.respawns, back.landed], [0, 0, 0, 1, 1]);
  assert.equal(back.fall, 'none');
  assert(!back.street && !back.guide);
  return {
    input: mobile ? 'two-finger' : 'Shift+S and Space',
    guide: ready.guide.split('\n').slice(1).join(' '),
    contrast: +ready.contrast.toFixed(2),
    apex: Math.max(...leap.map((d) => d.y)),
    landing: [landed.x, landed.y, landed.z],
    impactY: impacts[0].y,
    impactFrames: impacts.length,
    respawns: back.respawns,
    returnedTo: back.area,
  };
}

async function orbit(page, cdp, mobile) {
  const canvas = page.locator('#world canvas');
  const point = await canvas.evaluate((el) => {
    for (const u of [0.5, 0.62, 0.37, 0.76, 0.24]) {
      for (const v of [0.5, 0.38, 0.6, 0.28, 0.72]) {
        const x = innerWidth * u,
          y = innerHeight * v;
        if (document.elementFromPoint(x, y) === el) {
          return { x, y, yaw: Number(el.dataset.yaw), pitch: Number(el.dataset.pitch) };
        }
      }
    }
    return null;
  });
  assert(point, 'The HUD covers the playable studio');
  const { x, y, yaw, pitch } = point;
  async function drag(dx, dy) {
    const touch = (type, touchPoints) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [{ x, y, id: 1 }]);
    // A one-event teleport is interpreted as a fling by Chromium, which
    // suppresses the next tap's click. Reproduce a deliberate thumb drag.
    for (let i = 1; i <= 8; i++) {
      await page.evaluate(() => new Promise(requestAnimationFrame));
      await touch('touchMove', [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8, id: 1 }]);
    }
    await touch('touchEnd', []);
  }
  if (mobile) await drag(54, 36);
  else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 54, y + 36, { steps: 5 });
    await page.mouse.up();
  }
  await page.waitForFunction(
    ({ yaw, pitch }) => {
      const c = document.querySelector('#world canvas');
      return (
        +c.dataset.yaw < yaw - 4 && +c.dataset.pitch > pitch + 2 && !c.classList.contains('held')
      );
    },
    { yaw, pitch }
  );
  if (mobile) await drag(-54, -36);
  else await page.locator('[aria-label="Reset camera"]').click();
  assert.deepEqual(await canvas.evaluate((el) => [+el.dataset.yaw, +el.dataset.pitch]), [
    yaw,
    pitch,
  ]);
}

async function test(browser, width, height) {
  const mobile = width < 600;
  const issues = [];
  const context = await localContext(browser, width, height, issues);
  const page = await context.newPage();
  page.setDefaultTimeout(45000);

  const cdp = await context.newCDPSession(page);
  const press = async (selector) => {
    const item = page.locator(selector);
    await item.waitFor();
    return mobile ? item.tap() : item.press('Enter');
  };
  const arrive = (name) =>
    page.waitForFunction((name) => {
      const d = document.querySelector('#world canvas').dataset;
      return d.area === name && !d.transfer && !d.walk && !d.leap && d.fallPhase === 'none';
    }, name);
  try {
    await load(page);
    await orbit(page, cdp, mobile);
    await press('.enter');
    await press('#begin');
    await arrive('About');
    const rounds = [];
    for (let round = 0; round < 2; round++) {
      if (mobile) await press('.map-toggle');
      else await page.keyboard.press('m');
      await press('[data-mode=ride]');
      const work = '.destinations button:has-text("Work")';
      // The mouse can warp when the map hands pointer lock to the canvas.
      // Check both keyboard activation and the actual click on the repeat.
      if (!mobile && round === 1) await page.locator(work).click();
      else await press(work);
      await arrive('Work');
      await page.locator('.notice').waitFor({ state: 'hidden' });
      const initial = await page.evaluate(() => ({
        ...document.querySelector('#world canvas').dataset,
      }));
      assert.deepEqual(initial.position.split(',').map(Number), [14, 0, -26]);
      assert.equal(+initial.yaw, 0);
      assert.equal(+initial.jumpsLanded, round);
      assert.equal(+initial.respawns, round);
      const input = await controls(page, cdp, mobile);
      const stop = capture && !mobile && round === 1 ? await record(cdp) : null;
      await page.evaluate(traceFrames);
      if (stop) await page.waitForTimeout(440);
      await input.run();
      await page.waitForFunction(() => {
        const d = window.crossingTrace.at(-1);
        return d.ready && d.target === 'Contact' && d.z >= -22.25;
      });
      await input.jump();
      await page.waitForFunction(() =>
        window.crossingTrace.some((d) => d.leap || d.fall !== 'none')
      );
      assert(
        await page.evaluate(() => window.crossingTrace.some((d) => d.leap)),
        'Failed to launch with ' + (mobile ? 'the second finger' : 'Space')
      );
      await input.release();
      if (capture && mobile && round === 0) {
        await page.waitForFunction(() => window.crossingTrace.some((d) => d.leap && d.z >= -19.1));
        await page.screenshot({ path: join(scratch, 'jump-' + width + '.png'), scale: 'css' });
      }
      await arrive('Contact');
      assert.equal(
        await page
          .locator('.place')
          .innerText()
          .then((t) => t.toLowerCase()),
        'contact'
      );
      await page.waitForTimeout(625);
      // Follow the same line south. At x=14 there is no bridge to the Meeting roof.
      await input.run();
      await page.waitForFunction(() => window.crossingTrace.some((d) => d.fall === 'freefall'));
      await input.release();
      await arrive('Studio');
      const frames = await page.evaluate(() => window.finishTrace());
      const result = verify(frames, mobile);
      if (stop) {
        await page.waitForTimeout(760);
        const apex = frames.find((d) => d.leap && d.y === result.apex);
        result.video = await stop(apex.time);
      }
      rounds.push(result);
    }
    // A fresh primary tap (or Space) still works when stationary after the
    // two-finger releases and does not repeat on landing.
    await page.evaluate(traceFrames);
    if (mobile) await press('.jump');
    else await page.keyboard.press('Space');
    await page.waitForFunction(() => window.crossingTrace.some((d) => d.y > 0.8));
    await page.waitForFunction(() => window.crossingTrace.at(-1).y === 0);
    await page.waitForTimeout(260);
    const stationary = await page.evaluate(() => window.finishTrace());
    assert(
      stationary.every(
        (d) => d.area === 'Studio' && d.x === 0 && d.z === 0 && !d.power && !d.respawns
      )
    );
    assert.equal(stationary.filter((d, i) => d.y > 0 && stationary[i - 1]?.y === 0).length, 1);
    const slide = await slideFromStudio(page, cdp, mobile);
    assert.deepEqual(issues, []);
    return { width, height, orbitReset: true, rounds, stationaryJump: true, slide };
  } catch (error) {
    console.error({
      width,
      issues,
      last: await page
        .evaluate(
          () =>
            window.crossingTrace?.at(-1) ?? { ...document.querySelector('#world canvas')?.dataset }
        )
        .catch(() => null),
    });
    throw error;
  } finally {
    await context.close();
  }
}

let browser;
try {
  browser = await launch();
  await checkSession(browser);
  const results = [];
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ])
    results.push(await test(browser, width, height));
  if (capture) await mkdir(out, { recursive: true });
  if (capture)
    for (const file of ['jump-1440.png', 'jump-390.png', 'jump.mp4'])
      await copyFile(join(scratch, file), join(out, file));
  console.log(JSON.stringify({ ok: true, browser: browser.version(), results }));
} finally {
  await browser?.close();
  await rm(scratch, { recursive: true, force: true });
}
