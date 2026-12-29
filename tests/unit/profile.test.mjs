import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { page } from '../../src/features/portfolio/pages.js';
import { career, skillGroups } from '../../src/features/portfolio/profile.js';
import { snapshot } from '../../src/features/portfolio/portfolio-snapshot.js';

test('About keeps all public timeline categories and local logo fallbacks', () => {
  const about = page('/about');
  for (const type of ['Work', 'Education', 'Organizational', 'Certification']) {
    assert.ok(about.includes('data-history="' + type + '"'));
    assert.ok(career(snapshot.about, type).length);
  }
  const logos = new Set(career(snapshot.about, 'Work').map((item) => item.logo));
  assert.ok(logos.size > 1);
  for (const item of snapshot.about.experience) {
    if (!item.logoFile) continue;
    assert.ok(about.includes('/assets/profile/' + item.logoFile));
    assert.ok(existsSync(new URL('../../public/assets/profile/' + item.logoFile, import.meta.url)));
  }
  assert.doesNotMatch(about, /cloudflarestorage|\?X-Amz-|#download/i);
  assert.match(about, /data-skill="1"/);
});

test('The reader sorts work, labels ongoing jobs and keeps a single certification date', () => {
  const entry = { type: 'Work', title: 'Role', organization: 'Company', startDate: '2024-01-31' };
  const rows = {
    experience: [
      { ...entry, endDate: '2025-02' },
      { ...entry, startDate: '2026-09', title: 'New role' },
      { ...entry, type: 'Certification' },
      { ...entry, title: ' ' },
      null,
    ],
  };
  assert.deepEqual(
    career(rows, 'Work').map((item) => item.period),
    ['Sep 2026 – Present', 'Jan 2024 – Feb 2025']
  );
  assert.equal(career(rows, 'Certification')[0].period, 'Jan 2024');
  assert.equal(
    career({ experience: [{ ...entry, startDate: 'Spring 2021' }] }, 'Work')[0].period,
    'Spring 2021'
  );
});

test('Profile projections exclude identity data, third-party images and signed references', () => {
  const entry = {
    type: 'Work',
    organization: 'Example Lab',
    title: '<script>bad()</script>',
    startDate: '2025-02',
    email: 'private@example.invalid',
    logoFile: '../../private',
  };
  const base = 'https://assets.naufalrf.net/about/logo.png';
  for (const logoUrl of [
    'javascript:bad()',
    base + '?private=1',
    base.replace('/about/', '/resumes/'),
    'https://example.invalid/a.png',
    '',
  ]) {
    const [row] = career({ experience: [{ ...entry, logoUrl }] }, 'Work');
    assert.equal(row.logo, undefined);
    assert.equal(row.initials, 'EL');
    assert.ok(!JSON.stringify(row).includes('private'));
  }
  assert.equal(career({ experience: [{ ...entry, logoUrl: base }] }, 'Work')[0].logo, base);
  assert.deepEqual(
    skillGroups({
      skills: [
        null,
        {},
        { category: 'Cloud', name: 'Docker' },
        { category: 'Cloud', name: 'Docker' },
        { category: '__proto__', name: 'A' },
      ],
    }),
    [
      ['Cloud', 'Docker'],
      ['__proto__', 'A'],
    ]
  );
});

test('About opens the embedded CV viewer without direct PDF links', () => {
  assert.match(page('/about'), /Read my CV/);
  assert.match(page('/about'), /portrait\.webp/);
  const cv = page('/cv');
  assert.match(cv, /id="cv-reader"/);
  assert.doesNotMatch(cv, /href="\/cv"|\.pdf/i);
  assert.doesNotMatch(
    cv,
    /class="resume"|data-print-cv|id="download"|X-Amz-|cloudflarestorage|class="skills"|<form/
  );
});

test('services render original SVG illustrations with their case studies before hydration', () => {
  const services = page('/services');
  assert.match(services, /System integration/);
  assert.match(services, /Mentoring/);
  assert.match(services, /Speaking/);
  assert.equal((services.match(/class="ra-sample"/g) || []).length, 3);
  assert.doesNotMatch(services, /<img|<image|\.webp|\.png|\.jpe?g/i);
  const samples = [...services.matchAll(/<a class="ra-sample" href="#([^"]+)">([\s\S]*?)<\/a>/g)];
  assert.deepEqual(
    samples.map(([, path]) => path),
    ['/projects/digistar-club', '/projects/photobon-id-hardware-device', '/projects/monevhub']
  );
  const plates = samples.map(([, , plate]) => plate);
  assert.equal(new Set(plates.map((plate) => plate.match(/pattern id="([^"]+)"/)[1])).size, 3);
  for (const [i, plate] of plates.entries()) {
    assert.match(plate, /^<svg .*aria-hidden="true" focusable="false"/);
    assert.ok(plate.includes('ra-' + ['cursor', 'receipt', 'approval'][i]));
    assert.match(plate, /<span>.+ ↗<\/span>/);
  }
});
