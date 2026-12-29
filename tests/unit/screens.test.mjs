import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenRows } from '../../src/features/portfolio/screens.js';
import { publicationList, publications } from '../../src/features/portfolio/editorial.js';
import { dayRange, availabilityPath } from '../../src/features/booking/calendar.js';
import { portfolio } from '../../src/features/portfolio/content.js';
import { snapshot } from '../../src/features/portfolio/portfolio-snapshot.js';

const read = (values) => async (path) => {
  assert.ok(Object.hasOwn(values, path), 'Unexpected read ' + path);
  return values[path];
};

test('each data-backed projection exposes multiple entries from the offline source', async () => {
  const feeds = new Map();
  const app = portfolio((area, rows) => feeds.set(area, rows));
  for (const id of [1, 2, 3, 4, 5, 6, 7, 9, 11]) {
    await app.feed(id);
    const rows = feeds.get(id);
    assert.ok(rows?.length >= 2, 'Only one slide on area ' + id);
    assert.ok(rows.every((row) => row.title.trim() && (!row.path || row.path.startsWith('/'))));
  }
  assert.equal(feeds.get(2).length, snapshot.achievements.achievements.length);
  assert.ok(
    feeds.get(3).every((r) => r.image?.startsWith('work/') && r.path === '/projects/' + r.slug)
  );
  assert.equal(feeds.get(7).length, snapshot.blogs.blogs.length);
  assert.equal(feeds.get(1).at(-1).path, '/cv');
  assert.ok(feeds.get(11).some((row) => row.path === '/ngl'));
  assert.equal(feeds.get(9)[0].image, '/assets/portrait.webp');
});

test('updated profile fields reach the right boards without copying private data', async () => {
  const about = {
    fullName: 'Studio Owner',
    roles: ['Engineer'],
    avatarUrl: 'https://assets.naufalrf.net/about/live.webp',
    email: 'private@example.org',
    resumeUrl: 'https://key.example.org/private.pdf',
    skills: [
      { name: 'React', category: 'Frontend' },
      { name: 'HTTP', category: 'Frontend' },
    ],
    experience: [
      {
        title: 'Maker',
        type: 'Work',
        organization: 'Lab',
        startDate: '2024-03',
        logoUrl: 'https://assets.naufalrf.net/about/mark.png',
      },
      { title: 'Engineering', type: 'Education', organization: 'College' },
    ],
    socialLinks: [{ platform: 'github', url: 'https://github.com/example' }],
  };
  const get = read({
    '/about': about,
    '/links': [
      { label: 'Studio profile', url: 'https://github.com/example' },
      { label: 'Ask me', url: 'https://ngl.naufalrf.net' },
      { label: 'Hidden', url: 'https://example.org', visible: false },
      { label: 'Private', url: 'https://wa.me/1234567890' },
    ],
  });
  const cv = await screenRows(9, get);
  assert.deepEqual(
    cv.map((r) => r.title),
    ['Studio Owner', 'Maker', 'Engineering']
  );
  assert.equal(cv[0].image, about.avatarUrl);
  assert.equal(cv[1].image, about.experience[0].logoUrl);
  assert.equal((await screenRows(6, get))[0].sub, 'React · HTTP');
  assert.deepEqual(
    (await screenRows(4, get)).map((row) => row.path),
    [undefined, '/links', '/contact/meeting']
  );
  const links = await screenRows(11, get);
  assert.deepEqual(
    links.map((row) => row.title),
    ['Studio profile', 'Ask me']
  );
  assert.equal(links[1].path, '/ngl');
  assert.doesNotMatch(JSON.stringify([cv, links]), /private|\.pdf|Hidden|Private|1234567890/);
});

test('all future slots on one day appear in time order without a stale reservation ID', async () => {
  const date = dayRange()[2];
  const slot = (id, hour) => ({
    id,
    date,
    startTime: hour + ':00',
    endTime: hour + ':30',
    duration: 30,
  });
  const get = read({
    [availabilityPath]: {
      [date]: [slot('private-a', '14'), slot('private-b', '09'), slot('private-a', '15')],
    },
  });
  const slots = await screenRows(10, get);
  assert.equal(slots.length, 2);
  assert.ok(slots[0].title.includes('09:00'));
  assert.ok(slots[1].title.includes('14:00'));
  assert.doesNotMatch(JSON.stringify(slots), /private/);
  assert.deepEqual(await screenRows(10, read({ [availabilityPath]: null })), []);
  assert.equal((await screenRows(10, read({ [availabilityPath]: {} })))[0].path, '/contact');
});

test('article dates sort newest first, calendar errors and missing dates keep source order at the end', () => {
  const rows = ['2024-08-23', '2026-02-31', '2026-02-08', '', '2025-06-28'].map(
    (publishedAt, i) => ({
      title: 'Research ' + i,
      url: 'https://example.org/' + i,
      description: 'Summary',
      publishedAt,
    })
  );
  const ordered = publications(rows);
  assert.deepEqual(
    ordered.map((item) => item.publishedAt),
    ['2026-02-08', '2025-06-28', '2024-08-23', '', '']
  );
  assert.equal(ordered.at(-1).title, 'Research 3');
  const html = publicationList(ordered);
  assert.equal(html.match(/class="article-art /g).length, 5);
  assert.equal(html.match(/<details class="article-record" open>/g).length, 1);
});

test('publications share the normalized live list and a deliberately empty list stays empty', async () => {
  const blogs = [
    {
      title: 'New <paper>',
      source: 'Lab',
      description: '<img src=x onerror=bad()>',
      publishedAt: '2026-02-12 10:00:00+07',
      url: 'https://news.example.org/a?utm_source=old',
    },
    { title: 'Duplicate', url: 'https://news.example.org/a' },
    { title: 'Unsafe', url: 'javascript:test()' },
    { title: 'Withdrawn', visible: false, url: 'https://news.example.org/c' },
  ];
  const rows = await screenRows(7, read({ '/blogs': { blogs } }));
  assert.deepEqual(rows, [{ title: 'New <paper>', sub: 'Lab · Feb 2026' }]);
  const output = publicationList(publications(blogs));
  assert.match(output, /New &lt;paper&gt;/);
  assert.doesNotMatch(output, /<img|javascript:|utm_source|Duplicate|Withdrawn/);
  const empty = await screenRows(7, read({ '/blogs': { blogs: [] } }));
  assert.equal(empty[0].title, 'No publications yet');
});
