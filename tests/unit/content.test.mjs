import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestMessages, initials } from '../../src/features/guestbook/entries.js';
import { safeUrl, projectEntry, markdown } from '../../src/features/portfolio/content.js';
import { page } from '../../src/features/portfolio/pages.js';

test('preserve public CMS slugs while keeping the screen image registry local', () => {
  for (const slug of [
    '',
    '//test',
    '../read',
    'a/b',
    'x?admin',
    'x#frag',
    '<i>',
    'a%2Fb',
    'a'.repeat(161),
  ])
    assert.equal(projectEntry({ slug, title: 'Text' }), undefined);
  const entry = projectEntry({
    slug: 'monevhub',
    title: 'MonevHub',
    category: 'Web Development',
    imageUrl: 'https://untrusted.invalid/a',
    techStack: ['Astro', 'TypeScript'],
  });
  assert.equal(entry.type, 'Web');
  assert.equal(entry.sub, 'Astro · TypeScript');
  assert.equal(entry.image, 'work/monevhub.webp');
  const fresh = projectEntry({ slug: 'hello-world', title: 'Hello', category: 'IoT & Hardware' });
  assert.equal(fresh.path, '/projects/hello-world');
  assert.equal(fresh.image, undefined);
  assert.equal(fresh.type, 'Hardware');
  assert.equal(projectEntry({ slug: 'demo', title: 'Demo', category: '__proto__' }).type, 'Other');
});

test('guestbook projects public text only and never assumes a user is present', () => {
  const data = guestMessages({
    entries: [
      null,
      {},
      { message: ' ' },
      { message: '  hello ', email: 'not public', user: { name: 'Nau', image: 'secret' } },
      { message: '<svg onload=test>' },
    ],
  });
  assert.deepEqual(data, [
    { title: 'hello', author: 'Nau' },
    { title: '<svg onload=test>', author: 'Guest' },
  ]);
  assert.deepEqual(guestMessages({ entries: 'invalid' }), []);
});

test('external portfolio and chat links must be HTTPS without credentials', () => {
  for (const u of [
    null,
    '#',
    'http://example.org',
    'javascript:void(0)',
    'https://test@example.org',
    'data:application/x,1',
    '//example.org',
  ])
    assert.equal(safeUrl(u), undefined);
  assert.equal(safeUrl('https://example.org/page').hostname, 'example.org');
});

test('the text renderer handles emphasis, code, lists and safe links without active HTML', () => {
  const prev = globalThis.document;
  const tags = [];
  function node(type) {
    tags.push(type);
    return {
      children: [],
      append(...items) {
        this.children.push(...items);
      },
      set innerHTML(value) {
        throw new Error('unsafe HTML write: ' + value);
      },
    };
  }
  try {
    globalThis.document = { createElement: node };
    const host = node('article');
    markdown(
      host,
      '## Hi\n- **One**\n- `Two`\n\n[good](https://example.org/) [bad](javascript:test) <img src=x>\n```ts\n<script>alert(1)</script>\n```'
    );
    assert.deepEqual(tags, ['article', 'h3', 'ul', 'li', 'strong', 'li', 'code', 'p', 'a', 'pre']);
    const output = JSON.stringify(host);
    assert.ok(output.includes('<script>') && output.includes('noopener noreferrer'));
  } finally {
    if (prev) globalThis.document = prev;
    else delete globalThis.document;
  }
});

test('static guestbook pages leave the composer empty until session verification', () => {
  for (const config of [{}, { live: true }, { live: true, signed: true, guestbookReady: true }]) {
    for (const path of ['/auth/sign-in', '/auth/error', '/guestbook']) {
      const html = page(path, config);
      assert.doesNotMatch(html, /<form|id="(?:login|logout)"|\/api\/auth|guestbook_token/i);
      if (path === '/guestbook') {
        assert.match(html, /<div id="write-note"><\/div>/);
        assert.match(html, /id="notes"/);
      }
      if (path !== '/guestbook') assert.match(html, /#\/guestbook/);
    }
    for (const path of ['/contact', '/ngl'])
      assert.doesNotMatch(page(path, config), /id="(?:note|write-note|notes)"/);
  }
});

test('guest posts keep only allowed portraits and valid dates with a text fallback', () => {
  const url = 'https://lh3.googleusercontent.com/a/valid_42=s96-c';
  const example = (image, createdAt) =>
    guestMessages({
      entries: [{ message: 'ok', user: { name: 'Visitor Two', image }, createdAt }],
    })[0];
  assert.deepEqual(example(url, '2026-12-24T20:00:00Z'), {
    title: 'ok',
    author: 'Visitor Two',
    avatar: url,
    date: '2026-12-24T20:00:00.000Z',
  });
  assert.equal(initials('Visitor Two'), 'VT');
  assert.equal(initials('🎮 Player'), '🎮P');
  for (const photo of [
    null,
    'http://lh3.googleusercontent.com/a/a',
    url + '?token=value',
    url + '#bad',
    'https://lh3.googleusercontent.com.other.invalid/a/a',
    'https://a@lh3.googleusercontent.com/a/a',
    'data:image/svg+xml,foo',
  ]) {
    assert.deepEqual(example(photo, 'not a date'), { title: 'ok', author: 'Visitor Two' });
  }
});
