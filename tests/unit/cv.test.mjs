import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.mjs';

const site = 'https://3d.naufalrf.net';
const admin = 'https://admin.naufalrf.net';
const base = admin + '/api/v1/public/';
const signed =
  'https://fixture.r2.cloudflarestorage.com/resumes/fixture.pdf?X-Amz-Signature=synthetic-marker';
const profile = { fullName: 'Test Pilot', skills: ['Drawing'] };
const html = '<h1>Curriculum vitae</h1><canvas id="cv-page"></canvas>';
// A single synthetic PNG pixel. No page, PDF, URL or credentials from the real site.
const image =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const sample = { page: 1, total: 2, image, text: 'Sample page\nhttps://example.invalid/work' };
const privateHeaders = {
  Location: signed,
  Link: '<' + signed + '>; rel="alternate"',
  'Set-Cookie': 'internal=synthetic-marker',
  'Content-Disposition': 'attachment; filename="synthetic-marker.pdf"',
  'Content-Range': 'bytes 0-3/250',
  'Accept-Ranges': 'bytes',
  'Cache-Control': 'public, max-age=86400',
};
const injected = {
  authorization: 'Bearer visitor-marker',
  cookie: 'profile=visitor-marker',
  referer: site + '/?visitor-marker',
  'x-forwarded-for': '192.0.2.10',
  'x-service-token': 'visitor-marker',
  'x-real-ip': '192.0.2.11',
};
const exposed =
  /synthetic-marker|visitor-marker|X-(?:Amz|Goog)-Signature|cloudflarestorage|\/resumes\/|resumeUrl|%PDF-|application\/pdf/i;
const reply = (data) => Response.json({ success: true, data }, { headers: privateHeaders });

function check(name, run) {
  test(name, async () => {
    const original = globalThis.fetch;
    const calls = [],
      files = [];
    const mock = { reply: () => reply(sample) };
    globalThis.fetch = async (url, options) => {
      calls.push(new Request(url, options));
      return mock.reply();
    };
    const ASSETS = {
      fetch(request) {
        files.push(request);
        return new Response(request.method === 'HEAD' ? null : html, {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      },
    };
    async function call(path = '/api/cv?page=1', init = {}, binding = admin) {
      calls.length = files.length = 0;
      const response = await worker.fetch(new Request(site + path, init), {
        ADMIN_API_URL: binding,
        ASSETS,
      });
      const { status, headers } = response;
      const body = await response.text();
      assert.ok(
        !exposed.test(JSON.stringify([...headers])),
        'Private metadata in response headers'
      );
      assert.ok(!exposed.test(body), 'Private data in response body');
      for (const key of [
        'location',
        'link',
        'set-cookie',
        'content-disposition',
        'content-range',
        'accept-ranges',
      ])
        assert.ok(!headers.has(key), 'Unexpected response header ' + key);
      assert.equal(headers.get('referrer-policy'), 'no-referrer');
      assert.equal(headers.get('x-content-type-options'), 'nosniff');
      if (files.length) {
        assert.equal(calls.length, 0);
        assert.equal(files.length, 1);
        assert.equal(files[0].url, site + '/cv/');
        assert.match(headers.get('content-type'), /^text\/html\b/i);
        assert.equal(headers.get('x-robots-tag'), 'noindex');
        return { status, body, headers };
      }
      assert.ok(calls.length <= 1, 'Never follow a redirect or fetch a storage object');
      for (const sent of calls) {
        assert.equal(sent.url, base + path.slice('/api/'.length));
        assert.equal(sent.method, 'GET');
        assert.equal(sent.redirect, 'manual');
        assert.equal(sent.headers.get('x-portfolio-source-app'), '3d-astro');
        assert.equal(
          sent.headers.get('x-portfolio-source-path'),
          path === '/api/about' ? '/about' : '/cv'
        );
        for (const header of [...Object.keys(injected), 'range', 'if-range'])
          assert.ok(!sent.headers.has(header));
      }
      assert.match(headers.get('cache-control'), /private/);
      assert.match(headers.get('cache-control'), /no-store/);
      assert.match(headers.get('content-type'), /^application\/json(?:;|$)/i);
      const json = JSON.parse(body);
      if (!response.ok) {
        assert.equal(json.success, false);
        assert.ok(!Object.hasOwn(json, 'data'));
      }
      return { status, headers, json };
    }
    try {
      await run({ mock, call, calls, files });
    } finally {
      globalThis.fetch = original;
    }
  });
}

check(
  'CV navigation uses only the static Astro reader, including HEAD and legacy URLs',
  async ({ call, files, calls }) => {
    for (const [path, method, accept] of [
      ['/cv', 'GET', 'text/html'],
      ['/cv/', 'HEAD', 'application/pdf'],
      ['/cv?resumeUrl=' + encodeURIComponent(signed), 'GET', 'application/pdf'],
      ['/cv/?download=1', 'GET', 'text/markdown'],
    ]) {
      const result = await call(path, { method, headers: { ...injected, accept } });
      assert.equal(result.status, 200);
      assert.equal(result.body, method === 'HEAD' ? '' : html);
      assert.equal(files[0].method, method);
      for (const key of Object.keys(injected)) assert.ok(!files[0].headers.has(key));
      assert.match(result.headers.get('content-security-policy'), /object-src 'none'/);
    }
    for (const method of ['POST', 'PUT', 'DELETE']) {
      assert.equal((await call('/cv', { method })).status, 405);
      assert.equal(files.length + calls.length, 0);
    }
  }
);

check(
  'the preview forwards one page request and returns only the four reader fields',
  async ({ mock, call, calls }) => {
    for (const page of [1, 2, 9, 10, 12]) {
      const expected = { ...sample, page, total: 12 };
      if (page === 12) expected.text = 'A'.repeat(20000);
      mock.reply = () =>
        Response.json(
          {
            success: true,
            data: {
              ...expected,
              resumeUrl: signed,
              storageKey: 'synthetic-marker',
              pages: [sample],
            },
            message: signed,
          },
          { headers: privateHeaders }
        );
      const result = await call('/api/cv?page=' + page, {
        headers: {
          ...injected,
          range: 'bytes=0-3',
          'if-range': 'visitor-marker',
          'x-portfolio-source-app': 'visitor-marker',
          'x-portfolio-source-path': '/about',
          accept: 'application/pdf',
        },
      });
      assert.equal(result.status, 200);
      assert.deepEqual(result.json, expected);
      assert.equal(result.headers.get('x-robots-tag'), 'noindex');
      assert.equal(result.headers.get('cross-origin-resource-policy'), 'same-origin');
      assert.equal(calls.length, 1);
    }
  }
);

check(
  'only canonical page queries reach Admin, without direct navigation, writes or storage shortcuts',
  async ({ call, calls, files }) => {
    for (const query of [
      '',
      '?page=',
      '?page=0',
      '?page=-1',
      '?page=13',
      '?page=01',
      '?page=1.0',
      '?page=%31',
      '?p%61ge=1',
      '?page=+1',
      '?page=1&page=2',
      '?page=1&',
      '?page=1&download=true',
      '?page=1&resumeUrl=' + encodeURIComponent(signed),
      '?file=visitor-marker',
    ]) {
      assert.equal((await call('/api/cv' + query)).status, 400);
      assert.equal(calls.length + files.length, 0);
    }
    const path = '/api/cv?page=1';
    for (const alternate of ['/api/cv.pdf', '/api/cv/download', '/api/cv/']) {
      assert.equal((await call(alternate)).status, 404);
      assert.equal(calls.length + files.length, 0);
    }
    assert.equal((await call(path, { headers: { 'sec-fetch-mode': 'navigate' } })).status, 403);
    assert.equal(calls.length, 0);
    for (const method of ['HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      const { status } = await call(path, { method });
      assert.ok(status >= 400 && status < 500);
      assert.equal(calls.length + files.length, 0);
    }
    for (const binding of ['', 'https://example.invalid', signed]) {
      assert.equal((await call(path, {}, binding)).status, 503);
      assert.equal(calls.length, 0);
    }
  }
);

check(
  'invalid envelopes, page numbers, text or PNG values fail closed',
  async ({ mock, call, calls }) => {
    for (const data of [
      null,
      [],
      { resumeUrl: signed },
      { ...sample, page: 2 },
      { ...sample, page: '1' },
      ...[0, -1, 1.5, '2', 13].map((total) => ({ ...sample, total })),
      ...[
        undefined,
        {},
        'A'.repeat(20001),
        signed,
        'private X-Amz-Signature=synthetic-marker',
        'x-goog-signature=synthetic-marker',
        'https://test.r2.cloudflarestorage.com/private',
      ].map((text) => ({ ...sample, text })),
      ...[
        null,
        {},
        '',
        signed,
        'JVBERi0x' + 'A'.repeat(84),
        'data:image/png;base64,' + image,
        image.slice(0, 60),
        image.slice(0, -1),
        image.slice(0, 65) + '=' + image.slice(66),
        image.slice(0, -4) + '#?!%',
        image.slice(0, 64) + 'A'.repeat(3_000_004 - 64),
      ].map((image) => ({ ...sample, image })),
    ]) {
      mock.reply = () => reply(data);
      assert.equal((await call()).status, 503);
      assert.equal(calls.length, 1);
    }
    mock.reply = () => reply({ ...sample, page: 2, total: 1 });
    assert.equal((await call('/api/cv?page=2')).status, 503);
    for (const success of [false, undefined, 'true']) {
      mock.reply = () => Response.json({ success, data: sample, error: { message: signed } });
      assert.equal((await call()).status, 503);
    }
  }
);

check(
  'redirects, non-JSON bodies and Admin failures never expose storage details',
  async ({ mock, call, calls }) => {
    const failures = [
      [() => Promise.reject(new Error(signed)), 502],
      [() => Promise.reject(new DOMException(signed, 'TimeoutError')), 504],
      [() => Response.redirect(signed), 502],
      [
        () =>
          new Response('%PDF-1.7\n' + signed, {
            headers: { ...privateHeaders, 'Content-Type': 'application/pdf' },
          }),
        502,
      ],
      [
        () =>
          new Response('<html>' + signed + '</html>', { headers: { 'Content-Type': 'text/html' } }),
        502,
      ],
      [() => new Response('{"success":'), 502],
      [
        () =>
          Response.json({ success: true, data: sample }, { status: 206, headers: privateHeaders }),
        503,
      ],
      ...[null, [], signed].map((data) => [() => Response.json(data), 502]),
      ...[404, 503].map((status) => [
        () =>
          Response.json(
            { success: false, error: { message: signed } },
            { status, headers: privateHeaders }
          ),
        status,
      ]),
    ];
    for (const [respond, status] of failures) {
      mock.reply = respond;
      assert.equal((await call()).status, status);
      assert.equal(calls.length, 1);
    }
  }
);

check(
  'About strips private résumé references from both the profile and its envelope',
  async ({ mock, call, calls }) => {
    mock.reply = () =>
      Response.json(
        {
          success: true,
          message: signed,
          resumeUrl: signed,
          data: { ...profile, resumeUrl: signed },
        },
        { headers: privateHeaders }
      );
    const response = await call('/api/about', { headers: injected });
    assert.equal(response.status, 200);
    assert.deepEqual(response.json, { success: true, data: profile });
    assert.equal(calls.length, 1);
    for (const status of [200, 404, 503]) {
      mock.reply = () =>
        Response.json(
          { success: false, error: { message: signed }, data: { resumeUrl: signed } },
          { status, headers: privateHeaders }
        );
      assert.equal((await call('/api/about')).status, status === 404 ? 404 : 502);
      assert.equal(calls.length, 1);
    }
    for (const data of [null, signed, [{ resumeUrl: signed }]]) {
      mock.reply = () => reply(data);
      assert.equal((await call('/api/about')).status, 502);
    }
  }
);
