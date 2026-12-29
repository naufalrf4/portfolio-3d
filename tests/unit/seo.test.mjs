import test from 'node:test';
import assert from 'node:assert/strict';
import * as sitemap from '../../src/pages/sitemap.xml.js';
import * as robots from '../../src/pages/robots.txt.js';
import * as llms from '../../src/pages/llms.txt.js';
import * as rss from '../../src/pages/rss.xml.js';
import { markdownResponse } from '../../src/server/markdown.js';
import { catalog, owner, site } from '../../src/shared/catalog.js';
import { snapshot } from '../../src/features/portfolio/portfolio-snapshot.js';
import { work } from '../../src/features/portfolio/projects.js';

const indexed = [...catalog.values()].filter((entry) => entry.indexable);
const canonical = indexed.map((entry) => site + entry.path);
const values = (text, pattern) => Array.from(text.matchAll(pattern), (match) => match[1]);

async function documentText(endpoint, type) {
  assert.equal(endpoint.prerender, true);
  const response = await endpoint.GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), type + '; charset=utf-8');
  const text = await response.text();
  assert.doesNotMatch(text, /undefined|\[object Object\]|https?:\/\/[^\s<)]+[?#]/);
  return text;
}

test('sitemap emits each indexable canonical exactly once, with no API, auth, or query URLs', async () => {
  const xml = await documentText(sitemap, 'application/xml');
  assert.match(
    xml,
    /^<\?xml version="1.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/
  );
  const locations = values(xml, /<loc>([^<]+)<\/loc>/g);
  assert.equal(new Set(locations).size, locations.length);
  assert.deepEqual(locations, canonical);
  assert.ok(locations.includes(site + '/'));
  assert.equal(locations.filter((url) => url.startsWith(site + '/projects/')).length, work.length);
  assert.doesNotMatch(xml, /\/(?:api|auth|404|chat|ngl)(?:\/|<)/);
  assert.match(xml, /<\/urlset>\s*$/);
});

test('robots permits public crawlers and points them to the same canonical sitemap', async () => {
  const text = await documentText(robots, 'text/plain');
  assert.match(text, /^User-agent: \*\nAllow: \/\n/);
  assert.match(text, /^Disallow: \/api\/$/m);
  assert.match(text, /^Disallow: \/auth\/$/m);
  assert.ok(text.endsWith('Sitemap: ' + site + '/sitemap.xml\n'));
});

test('llms contains the owner, project and experiment directory, and no interactive secrets', async () => {
  const text = await documentText(llms, 'text/plain');
  assert.ok(text.startsWith('# ' + owner));
  assert.match(text, /Accept: text\/markdown/);
  const urls = values(text, /\]\((https:\/\/[^)]+)\)/g);
  assert.deepEqual(urls.sort(), [...canonical, site + '/rss.xml', site + '/sitemap.xml'].sort());
  assert.ok(!text.includes('mailto:'));
});

test('RSS has stable canonical GUIDs for the local article and five reviewed HTTPS publications', async () => {
  const xml = await documentText(rss, 'application/rss+xml');
  assert.match(xml, /<rss version="2.0" xmlns:atom="http:\/\/www.w3.org\/2005\/Atom">/);
  assert.ok(
    xml.includes('<atom:link href="' + site + '/rss.xml" rel="self" type="application/rss+xml"')
  );
  const items = values(xml, /<item>([\s\S]*?)<\/item>/g);
  assert.equal(items.length, 6);
  const urls = items.map((item) => {
    const [url] = values(item, /<link>([^<]+)<\/link>/g);
    assert.match(url, /^https:\/\//);
    assert.ok(item.includes('<guid isPermaLink="true">' + url + '</guid>'));
    assert.match(item, /<title>[^<]+<\/title>/);
    return url;
  });
  assert.deepEqual(urls, [
    site + '/publications/ink-knot',
    ...snapshot.blogs.blogs.map((item) => item.url.replace(/^http:/, 'https:')),
  ]);
  assert.equal(new Set(urls).size, items.length);
  assert.doesNotMatch(xml, /<pubDate>|<lastBuildDate>/);
});

function request(path, accept, method = 'GET') {
  const headers = accept == null ? {} : { accept };
  // Simulate a deployment alias. Canonicals must never come from that host.
  return markdownResponse(
    new Request('https://preview.example.invalid' + path + '?layout=wide', { method, headers }),
    path
  );
}

test('Markdown is opt-in and honors explicit quality, q=0, wildcards and the existing legacy alias', () => {
  for (const accept of [
    null,
    '',
    '*/*',
    'text/*',
    'text/html,application/xhtml+xml,*/*;q=0.8',
    'text/plain',
    'text/markdown;q=0',
    'text/markdown;q=0,*/*;q=1',
    'text/markdown;q=0,text/x-markdown;q=1',
    'text/html;q=0.9,text/markdown;q=0.8',
    'text/*;q=0.9,text/markdown;q=0.2',
    'text/markdown;q=0.5,*/*',
    'text/markdown;q=1.1',
    'text/markdown;q=-1',
    'text/markdown;q=oops',
    'text/markdown;q=0.5;q=1',
    'text/html;profile="a,text/markdown,b"',
  ])
    assert.equal(request('/about', accept), null, String(accept));
  for (const accept of [
    'text/markdown',
    'TEXT/MARKDOWN; CHARSET=UTF-8; Q=1.000',
    'text/x-markdown',
    'text/html;q=.2,text/markdown;q=.8',
    'text/markdown;q=1,text/html;q=1',
    'text/markdown;q=0.001,text/html;q=0,*/*;q=1',
    'text/markdown;q=.5,text/*;q=.2,*/*;q=1',
  ])
    assert.equal(request('/about', accept)?.status, 200, accept);
});

test('only GET and HEAD on known indexable pages negotiate Markdown', async () => {
  for (const { path, indexable } of catalog.values()) {
    const get = request(path, 'text/markdown');
    if (!indexable) {
      assert.equal(get, null, path);
      continue;
    }
    const head = request(path, 'text/markdown', 'HEAD');
    assert.equal(head.body, null, path);
    assert.equal(get.status, 200);
    for (const response of [head, get]) {
      assert.equal(response.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
      assert.equal(response.headers.get('Vary'), 'Accept');
      assert.equal(response.headers.get('Link'), '<' + site + path + '>; rel="canonical"');
      assert.equal(response.headers.get('Set-Cookie'), null);
    }
    const body = await get.text();
    assert.match(body, /^# \S/);
    assert.ok(body.includes('(' + site + path + ')'), path);
    assert.doesNotMatch(
      body,
      /preview\.example|layout=wide|https?:\/\/[^\s)]+[?#]|\[object Object\]|undefined/
    );
  }
  for (const method of ['POST', 'OPTIONS', 'PUT', 'DELETE'])
    assert.equal(request('/', 'text/markdown', method), null);
  for (const path of [
    '/missing',
    '/api/projects',
    '/projects/unlisted',
    '/projects/%2e%2e',
    '/projects/../../',
    '/__proto__',
  ])
    assert.equal(request(path, 'text/markdown'), null);
  assert.equal(
    request('/projects/', 'text/markdown').headers.get('Link'),
    '<' + site + '/projects>; rel="canonical"'
  );
});

test('Markdown uses project, publication and recognition snapshots and excludes guest entries', async () => {
  const read = (path) => request(path, 'text/markdown').text();
  const projects = await read('/projects');
  for (const [slug, title] of work)
    assert.ok(projects.includes('[' + title + '](' + site + '/projects/' + slug + ')'));
  assert.match(await read('/projects/monevhub'), /Next\.js · React/);
  const writing = await read('/publications');
  for (const article of snapshot.blogs.blogs) assert.ok(writing.includes(article.title));
  const awards = await read('/achievements');
  assert.match(await read('/about'), /\/achievements/);
  for (const award of snapshot.achievements.achievements) assert.ok(awards.includes(award.name));
  const wall = await read('/guestbook');
  assert.match(wall, /Visitor entries are available only/);
  assert.doesNotMatch(wall, /guestbook-start|\/auth\/|Demo|mailto:|Logged in|<form/);
});
