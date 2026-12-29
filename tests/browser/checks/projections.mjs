import assert from 'node:assert/strict';
import { load, origin } from '../browser.mjs';
import { dayRange } from '../../../src/features/booking/calendar.js';

// Exercise a real WebGL hit on touch and the same item through keyboard controls.
export default async function projections(page, mobile) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const activate = (s) => (mobile ? page.locator(s).tap() : page.locator(s).press('Enter'));
  const canvas = page.locator('#world canvas');
  const counter = page.locator('.screen-controls small');
  const current = page.locator('.frame-count');
  const enter = async () => {
    await load(page);
    await activate('.enter');
    await activate('#begin');
    await page.locator('#world.roaming canvas[data-area="About"]').waitFor();
  };
  const ride = async (area) => {
    if ((await canvas.getAttribute('data-area')) !== area) {
      await activate('.map-toggle');
      await activate('[data-mode=ride]');
      await activate('.destinations button:has-text("' + area + '")');
    }
    await page.locator('#world.roaming canvas[data-area="' + area + '"]').waitFor();
    await current.waitFor();
  };
  const open = async () => {
    if (mobile) await current.tap();
    else await canvas.press('Enter');
    await page.locator('#panel:visible').waitFor();
  };
  const resume = async () => {
    await activate('.reader-toolbar [data-resume]');
    await page.locator('#world.roaming:not([inert])').waitFor();
  };
  await enter();
  const counts = {};
  for (const [area, target] of [
    ['About', '.profile-role:focus'],
    ['Services', '.ra-service h2:focus'],
    ['Achievements', '#award-list details[open] summary:focus .award-caption strong'],
    ['Publications', '.blog-line:focus strong'],
    ['Links', '.social-lists a:focus span:nth-child(2)'],
    ['Guestbook', '.wall-entry:focus small'],
  ]) {
    await ride(area);
    counts[area] = await counter.textContent();
    assert.match(counts[area], /^01 \/ (0[2-9]|[1-9]\d+)$/);
    if (mobile) await activate('[data-command=later]');
    else await canvas.press(']');
    assert.match(await counter.textContent(), /^02/);
    const label = await current.getAttribute('aria-description');
    await open();
    assert.equal(new URL(page.url()).search, '');
    const title = await page.locator(target).textContent({ timeout: 3500 });
    assert.equal(label, area === 'Guestbook' ? 'Note by ' + title : title);
    await resume();
  }
  await ride('Work');
  counts.Work = await counter.textContent();
  if (mobile) {
    await page.touchscreen.tap(266, 192);
    await page
      .locator('.screen-controls small')
      .filter({ hasText: '03 /' })
      .waitFor({ timeout: 3000 });
    await page.touchscreen.tap(271, 308);
    await page.locator('#panel:visible').waitFor({ timeout: 3000 });
  } else {
    await canvas.press(']');
    await canvas.press(']');
    await open();
  }
  assert.equal(new URL(page.url()).pathname, '/projects/aira-camp');
  return counts;
}

// A projected time is a hint. Re-read availability when opening the picker.
// The second response can have a different ID or no longer include the time.
export async function meetingProjection(page) {
  const date = dayRange()[2];
  let calls = 0;
  await page.route(origin + '/api/session', (r) =>
    r.fulfill({ json: { reads: true, live: false } })
  );
  await page.route(origin + '/api/about', (r) => r.fulfill({ json: {} }));
  await page.route(origin + '/api/bookings/available?days=21', (r) => {
    const hours = ++calls === 3 ? [9] : [9, 14];
    const slots = hours.map((hour) => {
      const hh = String(hour).padStart(2, '0');
      return {
        id: 'response-' + calls + '-' + hh,
        date,
        startTime: hh + ':00',
        endTime: hh + ':30',
        duration: 30,
      };
    });
    return r.fulfill({ json: { [date]: slots } });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await load(page);
  const press = (s) => page.locator(s).press('Enter');
  await press('.enter');
  await press('#begin');
  await page.locator('canvas[data-area="About"]').waitFor();
  await press('.map-toggle');
  await press('[data-mode=ride]');
  await press('.destinations button:has-text("Meeting")');
  await page.locator('canvas[data-area="Meeting"]').waitFor();
  await page.locator('.screen-controls small').filter({ hasText: '01 / 02' }).waitFor();
  await press('[data-command=later]');
  const selected = await page.locator('.frame-count').getAttribute('aria-description');
  assert.match(selected, /14:00/);
  await press('.frame-count');
  await page.locator('[data-slot="response-2-14"]:focus').waitFor({ timeout: 4000 });
  assert.equal(await page.locator('#book').isVisible(), false);
  await press('.reader-toolbar [data-resume]');
  // The canvas stays mounted behind the reader. The first resumed frame
  // restores keyboard focusability on the actual hologram control.
  const open = page.locator('#world:not([inert]) .frame-count');
  await open.waitFor();
  assert.equal(await open.getAttribute('aria-description'), selected);
  await press('.frame-count');
  await page.locator('#panel:visible[data-route="/contact/meeting"]').waitFor();
  await page.locator('[data-day]:enabled').first().waitFor({ timeout: 4000 });
  assert.equal(await page.locator('[data-slot]').count(), 0);
  assert.equal(calls, 3);
}
