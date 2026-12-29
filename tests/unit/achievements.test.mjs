import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  achievementsPage,
  achievementsPreview,
  awardSlides,
  orderedAwards,
} from '../../src/features/portfolio/achievements.js';
import { page as reader } from '../../src/features/portfolio/pages.js';
import { snapshot } from '../../src/features/portfolio/portfolio-snapshot.js';
import { escape } from '../../src/features/portfolio/reader-elements.js';

const records = snapshot.achievements.achievements;
const publicBase = 'https://assets.naufalrf.net/achievements/';

test('The reader and hologram show newest results first with matching placements and posters', () => {
  const page = achievementsPage();
  assert.match(page, /<h1>Achievements\.<\/h1>/);
  assert.match(page, /<details class="award-result" open>/);
  assert.doesNotMatch(page, /<img[^>]+src="https?:|\?X-Amz-|onerror=/i);
  const slides = awardSlides(records);
  assert.equal(slides.length, records.length);
  const ordered = [...records].sort((a, b) => Number(b.monthYear) - Number(a.monthYear));
  assert.deepEqual(orderedAwards(records), ordered);
  for (const [index, slide] of slides.entries()) {
    const item = ordered[index];
    const [place, year] = slide.sub.split(' · ');
    assert.equal(place + ' ' + slide.title, item.name);
    assert.equal(year, item.monthYear);
    assert.equal(slide.path, '/achievements');
    assert.ok(page.includes(escape(slide.title)));
    assert.ok(page.includes(escape(item.location)));
    assert.ok(page.includes(escape(item.description)));
    assert.ok(page.includes(escape(item.externalUrl)));
    assert.ok(page.includes('/assets/' + slide.image));
    const asset = readFileSync(new URL('../../public/assets/' + slide.image, import.meta.url));
    assert.equal(asset.toString('ascii', 8, 12), 'WEBP');
  }
});

test('Award dates sort by month with stable ties, no hidden results and unknown dates last', () => {
  const rows = ['Mar 2024', '2023', '12/2024', '2024-01', '2024-03', '', 'January 2025'].map(
    (monthYear, i) => ({ monthYear, name: String(i) })
  );
  rows.push({ monthYear: '2026', name: 'hidden', visible: false });
  assert.deepEqual(
    orderedAwards(rows).map((row) => row.name),
    ['6', '2', '0', '4', '3', '1', '5']
  );
  assert.equal(rows[0].name, '0');
});

test('About links to the newest event and Work only presents projects', () => {
  const preview = achievementsPreview();
  assert.ok(reader('/about').includes(preview));
  assert.doesNotMatch(reader('/projects'), /award-preview|\/achievements/);
  const [featured] = awardSlides(records);
  assert.match(preview, /href="\/achievements" data-path="\/achievements"/);
  assert.ok(preview.includes(escape(featured.title)));
  assert.ok(preview.includes('/assets/' + featured.image));
  assert.doesNotMatch(preview, /<details|<h1>|https?:/);
});

test('A replacement photo from Admin overrides the cached cover, and removal clears the image', () => {
  const row = records.find((item) => item.name.includes('JIASIC'));
  const original = publicBase + '1788553479231-jiasicc.png';
  const live = (photos) => awardSlides([{ ...row, photos }])[0].image;
  assert.equal(live([original]), 'awards/jiasic.webp');
  assert.equal(live([publicBase + 'new.webp', original]), publicBase + 'new.webp');
  assert.equal(live([]), undefined);
  assert.equal(live([original + '?signature=private']), undefined);
});

test('Slides omit credentials, untrusted media and omitted fields without inventing a placement', () => {
  const item = {
    name: 'Demonstration',
    location: 'Example lab',
    monthYear: 'May 2026',
    description: 'not on the hologram',
    photos: [
      null,
      'javascript:bad()',
      'https://test.invalid/x',
      publicBase + '%2e%2e%2Fsecret',
      publicBase + 'photo.png#fragment',
      publicBase + 'photo.png?credentials=private',
      'https://assets.naufalrf.net/resumes/x.png',
    ],
    email: 'private@example.invalid',
    externalUrl: 'https://private@example.invalid',
  };
  assert.deepEqual(awardSlides([null, {}, { name: ' ' }, { ...item, visible: false }, item]), [
    { title: 'Demonstration', sub: 'May 2026 · Example lab', path: '/achievements' },
  ]);
  assert.deepEqual(awardSlides({}), []);
});
