import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { Miniflare } from 'miniflare';
import { site } from '../../src/shared/catalog.js';

const dist = resolve(process.env.DIST_DIR || 'dist');
const admin = 'https://admin.naufalrf.net';
const calls = [];
const hostile = '</script><script>window.untrusted=true</script>';
const fixture = {
  title: 'New "pilot" & hardware',
  slug: 'new-pilot',
  summary: 'A "new" sensor & screen',
  category: 'IoT & Hardware',
  techStack: ['ESP32'],
  content: hostile,
  privateField: 'must-be-excluded',
  images: [
    { url: 'https://untrusted.example/cover.webp' },
    { url: 'https://assets.naufalrf.net/projects/cover.webp' },
  ],
};
let reply = () => Response.json({ success: true, data: fixture });
async function assets(request) {
  const name = {
    '/': 'index.html',
    '/about/': 'about/index.html',
    '/guestbook/': 'guestbook/index.html',
    '/projects/': 'projects/index.html',
    '/publications/': 'publications/index.html',
    '/projects/monevhub/': 'projects/monevhub/index.html',
    '/404': '404.html',
    '/rss.xml': 'rss.xml',
  }[new URL(request.url).pathname];
  return new Response(
    request.method === 'HEAD' ? null : await readFile(resolve(dist, name || '404.html')),
    {
      status: name ? 200 : 404,
      headers: {
        'content-type': name === 'rss.xml' ? 'application/xml' : 'text/html; charset=utf-8',
      },
    }
  );
}

const contents = await readFile(resolve(dist, '_worker.js'), 'utf8');
const worker = new Miniflare({
  cf: false,
  workers: [
    {
      config: {
        name: 'site',
        compatibilityDate: '2026-10-30',
        manifest: {
          mainModule: 'worker.mjs',
          modulesRoot: dist,
          modules: { 'worker.mjs': { type: 'esm', contents } },
        },
        env: {
          ADMIN_API_URL: { type: 'text', value: admin },
          PUBLIC_SITE_URL: { type: 'text', value: site },
          ENABLE_WRITES: { type: 'text', value: 'true' },
          ASSETS: { type: 'fetcher', handler: assets },
        },
      },
      dev: {
        outboundService: {
          type: 'fetcher',
          handler: (request) => {
            calls.push(request);
            return reply();
          },
        },
      },
    },
  ],
});
after(() => worker.dispose());
beforeEach(() => {
  calls.length = 0;
});

const request = (path, options = {}) =>
  worker.dispatchFetch(site + path, { redirect: 'manual', ...options });

test('the built Pages Worker negotiates the same route as HTML, Markdown and HEAD', async () => {
  const html = await request('/about');
  assert.equal(html.status, 200);
  assert.match(html.headers.get('vary'), /Accept/i);
  assert.match(
    html.headers.get('content-security-policy'),
    /https:\/\/admin.naufalrf.net\/presence\/health/
  );
  assert.match(await html.text(), /<title>About/);
  for (const method of ['GET', 'HEAD']) {
    const md = await request('/about', { method, headers: { accept: 'text/markdown' } });
    assert.match(md.headers.get('content-type'), /^text\/markdown/);
    const text = await md.text();
    if (method === 'HEAD') assert.equal(text, '');
    else assert.match(text, /^# About/);
  }
  const xml = await request('/rss.xml');
  assert.equal(xml.headers.get('content-type'), 'application/rss+xml; charset=utf-8');
  assert.match(await xml.text(), /<rss /);
  assert.deepEqual(
    calls.map((request) => request.url),
    [admin + '/api/v1/public/blogs?limit=50']
  );
});

test('new CMS slugs work on first visit, without exposing arbitrary markup or fields', async () => {
  const response = await request('/projects/new-pilot?source=ignored', {
    headers: { cookie: 'untrusted', authorization: 'not-forwarded' },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store, no-transform');
  const html = await response.text();
  assert.ok(!html.includes(hostile));
  assert.doesNotMatch(html, /must-be-excluded|untrusted\.example/);
  assert.match(html, /name="description" content="A &quot;new&quot; sensor &amp; screen"/);
  assert.match(html, /href="https:\/\/3d\.naufalrf\.net\/projects\/new-pilot"/);
  assert.match(
    html,
    /property="og:image" content="https:\/\/assets\.naufalrf\.net\/projects\/cover.webp"/
  );
  const packed = JSON.parse(
    html.match(/<script id="initial-project" type="application\/json">(.*?)<\/script>/s)[1]
  );
  assert.equal(packed.content, hostile);
  assert.equal(packed.slug, fixture.slug);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, admin + '/api/v1/public/projects/new-pilot');
  for (const header of ['cookie', 'authorization', 'referer'])
    assert.equal(calls[0].headers.get(header), null);
  const md = await request('/projects/new-pilot', { headers: { accept: 'text/markdown' } });
  assert.match(await md.text(), /^# New "pilot" & hardware/);
  const head = await request('/projects/new-pilot', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('unpublishing defeats both snapshots and Markdown, outages leave published fallbacks usable', async () => {
  for (const status of [404, 410]) {
    reply = () => Response.json({ success: false }, { status });
    for (const accept of ['text/html', 'text/markdown']) {
      const response = await request('/projects/monevhub', { headers: { accept } });
      assert.equal(response.status, 404);
      assert.equal(response.headers.get('x-robots-tag'), 'noindex');
      assert.doesNotMatch(await response.text(), /<title>MonevHub/);
    }
  }
  reply = () => Response.json({ success: true, data: { ...fixture, visible: false } });
  assert.equal((await request('/projects/monevhub')).status, 404);
  reply = () => Response.json({ success: false }, { status: 503 });
  assert.match(await (await request('/projects/monevhub')).text(), /<title>MonevHub/);
  assert.equal((await request('/projects/not-published')).status, 404);
  reply = () => Response.json({ success: true, data: fixture });
  assert.equal((await request('/projects/wrong-slug')).status, 404);
});

test('without a Turnstile key the Worker allows only public guestbook reads', async () => {
  const before = calls.length;
  const legacy = await request('/api/auth/callback?guestbook_token=synthetic&guestbook_sync=1');
  assert.equal(legacy.status, 302);
  assert.equal(legacy.headers.get('location'), site + '/guestbook');
  assert.equal(legacy.headers.get('set-cookie'), null);
  const html = await (await request('/guestbook')).text();
  assert.match(html, /Visitor wall/);
  assert.match(html, /views\/visitor-wall\.webp/);
  assert.doesNotMatch(html, /id="(?:note|login|logout)"|\/api\/auth\//);
  const denied = await request('/api/guestbook', {
    method: 'POST',
    headers: { origin: site, 'content-type': 'application/json' },
    body: JSON.stringify({ message: 'Synthetic test', turnstileToken: 'fixture' }),
  });
  assert.equal(denied.status, 503);
  assert.equal(calls.length, before);
  reply = () => Response.json({ success: true, data: { entries: [] } });
  const feed = await request('/api/guestbook');
  assert.deepEqual(await feed.json(), { success: true, data: { entries: [] } });
  assert.equal(calls.length, before + 1);
  assert.equal(calls.at(-1).url, admin + '/api/v1/public/guestbook');
  assert.equal(calls.at(-1).method, 'GET');
});

test('live publication links, HTML, Markdown and RSS share a filtered archive that honors withdrawals', async () => {
  const saved = reply;
  try {
    let blogs = [
      {
        title: 'New paper & notes',
        url: 'https://example.org/paper?tracking=value',
        description: hostile,
        source: 'Lab',
        publishedAt: '2026-09-09 07:00:00+07',
        privateField: 'must-be-excluded',
      },
      { title: 'Private', url: 'https://example.org/private', visible: false },
      { title: 'Duplicate', url: 'https://example.org/paper' },
      { title: 'Invalid', url: 'javascript:test()' },
    ];
    reply = () => Response.json({ success: true, data: { blogs } });
    const html = await (await request('/publications')).text();
    assert.equal(calls.at(-1).url, admin + '/api/v1/public/blogs?limit=50');
    assert.match(html, /New paper &amp; notes/);
    assert.ok(html.includes('&lt;script&gt;'));
    assert.equal(
      JSON.parse(html.match(/id="initial-blogs" type="application\/json">(.*?)<\/script>/s)[1])
        .blogs.length,
      1
    );
    const md = await (
      await request('/publications', { headers: { accept: 'text/markdown' } })
    ).text();
    assert.ok(md.includes('[New paper & notes](https://example.org/paper)'));
    const xml = await (await request('/rss.xml')).text();
    assert.match(xml, /<pubDate>Wed, 09 Sep 2026 00:00:00 GMT<\/pubDate>/);
    assert.equal(xml.split('<item>').length, 2);
    for (const text of [html, md, xml]) {
      assert.doesNotMatch(
        text,
        /must-be-excluded|<script>window.untrusted|tracking=value|https:\/\/example.org\/private|javascript:test|Duplicate/
      );
    }
    blogs = [];
    assert.doesNotMatch(await (await request('/rss.xml')).text(), /<item>/);
    assert.match(await (await request('/publications')).text(), /No publications yet/);
    reply = () => new Response(null, { status: 503 });
    assert.match(await (await request('/rss.xml')).text(), /<item>/);
  } finally {
    reply = saved;
  }
});
