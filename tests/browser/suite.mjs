// Run the full matrix by default. BROWSER_WIDTH selects one viewport for iteration.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { launch, localContext, load, sizes, checkSession } from './browser.mjs';
import firstVisit from './checks/tour.mjs';
import hero from './checks/hero.mjs';
import routes from './checks/routes.mjs';
import game from './checks/game.mjs';
import mouseLook from './checks/mouse-look.mjs';
import motion from './checks/motion.mjs';
import multiplayer from './checks/multiplayer.mjs';
import media from './checks/media.mjs';
import terminals from './checks/terminals.mjs';
import projections, { meetingProjection } from './checks/projections.mjs';

const viewports = sizes.filter(
  ([width]) => !process.env.BROWSER_WIDTH || width === Number(process.env.BROWSER_WIDTH)
);
assert(viewports.length, 'Unknown BROWSER_WIDTH');
const browser = await launch();
const report = { browser: browser.version(), sizes: [], issues: [] };
const save = async () => {
  if (process.env.REPORT)
    await writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n');
};
try {
  await checkSession(browser);
  report.tour = await firstVisit(browser);
  for (const [width, height] of viewports) {
    const context = await localContext(browser, width, height, report.issues);
    try {
      const page = await context.newPage();
      await load(page);
      const result = { hero: await page.evaluate(hero), routes: await page.evaluate(routes) };
      await load(page);
      result.game = await page.evaluate(game);
      if (width === 390) report.terminals = await terminals(page);
      if (width === 390 || width === 1280) {
        report.projections ??= {};
        report.projections[width] = await projections(page, width === 390);
        if (width === 1280) await meetingProjection(page);
      }
      const checks = Object.values(result);
      for (const check of checks) assert.deepEqual([check.width, check.height], [width, height]);
      report.sizes.push(result);
      console.log(
        JSON.stringify({
          width,
          height,
          assertions: checks.reduce((sum, r) => sum + r.assertions, 0),
          failed: checks.flatMap((r) => r.failed),
        })
      );
      await save();
    } finally {
      await context.close();
    }
  }
  const ctx = await localContext(browser, 1280, 800, report.issues);
  try {
    for (const blocked of [false, true]) {
      const gamePage = await ctx.newPage();
      await mouseLook(gamePage, blocked);
      await gamePage.close();
    }
    const page = await ctx.newPage();
    for (const mode of ['lifecycle', 'loss']) {
      await load(page);
      report[mode] = await page.evaluate(hero, mode);
      assert.deepEqual(report[mode].skipped, [], mode);
    }
    report.motion = [];
    for (const preference of ['no-preference', 'reduce']) {
      await page.emulateMedia({ reducedMotion: preference });
      await load(page);
      const timings = await page.evaluate(motion);
      assert.equal(timings.reduced, preference === 'reduce');
      assert(timings.tripFrames > 0, 'No rendered frame on entering About');
      if (timings.reduced)
        assert.equal(timings.roofIdleFrames, 0, 'Reduced motion must not spin at idle');
      report.motion.push(timings);
    }
    report.media = await media(page);
  } finally {
    await ctx.close();
  }
  report.presence = await multiplayer(browser, report.issues);
  const checks = [...report.sizes.flatMap(Object.values), report.lifecycle, report.loss];
  assert.deepEqual(
    checks.flatMap((r) => r.failed),
    []
  );
  assert.deepEqual(report.issues, []);
  console.log(
    JSON.stringify({
      ok: true,
      browser: report.browser,
      assertions: checks.reduce((sum, r) => sum + r.assertions, 0),
      tour: report.tour,
      motion: report.motion,
      media: report.media,
      terminals: report.terminals,
      presence: report.presence,
    })
  );
} finally {
  await browser.close();
  await save();
}
