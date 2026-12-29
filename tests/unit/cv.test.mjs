import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.mjs';

const site = 'https://3d.naufalrf.net';
const admin = 'https://admin.naufalrf.net';
const about = admin + '/api/v1/public/about';
const host = 'sample-bucket.' + 'a'.repeat(32) + '.r2.cloudflarestorage.com';
const object = 'https://' + host + '/resumes/sample%20profile.pdf';
const signed = object + '?X-Amz-Signature=synthetic-marker&X-Amz-Expires=60';
const profile = { fullName: 'Test Pilot', skills: ['Drawing'] };
const bytes = new TextEncoder().encode('%PDF-1.7\n%\u00ff\n%%EOF\n');
const privateHeaders = {
  Location: signed,
  Link: '<' + signed + '>; rel="alternate"',
  'Set-Cookie': 'internal=synthetic-marker',
  'Content-Disposition': 'attachment; filename="synthetic-marker.pdf"',
};
const injected = {
  authorization: 'Bearer visitor-marker',
  cookie: 'profile=visitor-marker',
  referer: site + '/?visitor-marker',
  'x-forwarded-for': '192.0.2.10',
  'if-range': 'visitor-marker',
};

function profileResponse(resumeUrl) {
  return Response.json(
    { success: true, data: { ...profile, resumeUrl } },
    { headers: privateHeaders }
  );
}
function pdf(body = bytes, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: {
      ...privateHeaders,
      'Content-Type': 'application/pdf; charset=binary',
      'Content-Length': String(body.byteLength),
      ...headers,
    },
  });
}

function check(name, scenario) {
  test(name, async () => {
    const original = globalThis.fetch;
    const calls = [];
    const mock = {
      admin: () => profileResponse(signed),
      storage: () => pdf(),
      fetch(url, options) {
        const request = new Request(url, options);
        calls.push(request);
        if (request.url === about) return mock.admin();
        if (request.url === signed) return mock.storage(request);
        throw new Error('Unexpected upstream request');
      },
    };
    globalThis.fetch = mock.fetch;
    async function call(path = '/cv', init) {
      calls.length = 0;
      const request = new Request(site + path, init);
      const response = await worker.fetch(request, { ADMIN_API_URL: admin });
      const { headers, status } = response;
      if (request.method === 'HEAD' && response.ok) assert.equal(response.body, null);
      const body = new Uint8Array(await response.arrayBuffer());
      const text = new TextDecoder().decode(body);
      const exposed = /synthetic-marker|visitor-marker|X-Amz-|cloudflarestorage|\/resumes\//i;
      assert.ok(!exposed.test(JSON.stringify([...headers])), 'private data in response headers');
      assert.ok(!exposed.test(text), 'private data in response body');
      assert.ok(!headers.has('location') && !headers.has('set-cookie') && !headers.has('link'));
      assert.match(headers.get('cache-control'), /no-store/);
      assert.equal(headers.get('referrer-policy'), 'no-referrer');
      assert.equal(headers.get('x-content-type-options'), 'nosniff');
      assert.ok(calls.length <= 2);
      for (const [index, sent] of calls.entries()) {
        assert.ok(sent.url === (index ? signed : about), 'unexpected upstream URL or query');
        assert.equal(sent.method, 'GET');
        assert.equal(sent.redirect, 'manual');
        for (const header of Object.keys(injected)) assert.ok(!sent.headers.has(header));
        if (!index) assert.ok(!sent.headers.has('range'));
      }
      return { status, headers, body, text };
    }
    try {
      await scenario(mock, call, calls);
    } finally {
      globalThis.fetch = original;
    }
  });
}

check(
  'CV streams the Admin PDF inline and ignores visitor URLs and credentials',
  async (_, call, calls) => {
    for (const path of [
      '/cv',
      '/cv/',
      '/cv?resumeUrl=https://example.invalid&url=visitor-marker',
    ]) {
      const { status, headers, body } = await call(path, { headers: injected });
      assert.equal(status, 200);
      assert.deepEqual(body, bytes);
      assert.equal(headers.get('content-type'), 'application/pdf');
      assert.match(headers.get('content-disposition'), /^inline; filename="[^"]+\.pdf"$/);
      assert.equal(headers.get('content-length'), String(bytes.length));
      assert.equal(headers.get('accept-ranges'), 'bytes');
      assert.equal(headers.get('x-robots-tag'), 'noindex');
      assert.match(headers.get('cache-control'), /private/);
      assert.match(headers.get('cache-control'), /no-transform/);
      assert.equal(calls.length, 2);
      assert.equal(calls[0].headers.get('x-portfolio-source-path'), '/cv');
      assert.equal([...calls[1].headers].length, 0);
    }
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      assert.equal((await call('/cv', { method })).status, 405);
      assert.equal(calls.length, 0);
    }
  }
);

check(
  'CV HEAD uses the signed GET, cancels its body and ignores Range',
  async (mock, call, calls) => {
    let cancelled = false;
    mock.storage = () =>
      new Response(
        new ReadableStream({
          cancel() {
            cancelled = true;
          },
        }),
        {
          headers: { 'Content-Type': 'application/pdf', 'Content-Length': String(bytes.length) },
        }
      );
    const { status, headers, body } = await call('/cv/', {
      method: 'HEAD',
      headers: { ...injected, Range: 'bytes=1-3' },
    });
    assert.equal(status, 200);
    assert.equal(headers.get('content-length'), String(bytes.length));
    assert.equal(body.length, 0);
    assert.equal(calls.length, 2);
    assert.ok(!calls[1].headers.has('range'));
    assert.ok(cancelled);
  }
);

check(
  'CV forwards a single bounded, open or suffix byte range and preserves partial bytes',
  async (mock, call, calls) => {
    const n = bytes.length;
    for (const [range, start, end] of [
      ['bytes=0-3', 0, 3],
      ['bytes=4-', 4, n - 1],
      ['bytes=-3', n - 3, n - 1],
    ]) {
      const result = bytes.slice(start, end + 1);
      const span = 'bytes ' + start + '-' + end + '/' + n;
      mock.storage = () => pdf(result, 206, { 'Content-Range': span });
      const { status, headers, body } = await call('/cv', { headers: { ...injected, range } });
      assert.equal(status, 206);
      assert.deepEqual(body, result);
      assert.equal(headers.get('content-range'), span);
      assert.equal(headers.get('content-length'), String(result.length));
      assert.deepEqual([...calls[1].headers], [['range', range]]);
    }
  }
);

check(
  'CV drops malformed, multi-part or excessive ranges and bounds the 416 response',
  async (mock, call, calls) => {
    for (const range of [
      'items=1-4',
      'bytes=0-3,5-7',
      'bytes=-',
      'bytes=1234567890123-',
      'bytes=1-4 visitor-marker',
    ]) {
      const { status, body } = await call('/cv', { headers: { range } });
      assert.equal(status, 200);
      assert.deepEqual(body, bytes);
      assert.ok(!calls[1].headers.has('range'));
    }
    const span = 'bytes */' + bytes.length;
    for (const size of [span, signed, 'bytes */-1']) {
      mock.storage = () =>
        new Response(signed, {
          status: 416,
          headers: { ...privateHeaders, 'Content-Range': size },
        });
      const { status, headers } = await call('/cv', { headers: { range: 'bytes=999-' } });
      assert.equal(status, 416);
      assert.equal(headers.get('content-range'), size === span ? span : null);
    }
  }
);

check(
  'CV rejects unsolicited storage URLs before requesting an object',
  async (mock, call, calls) => {
    for (const value of [
      null,
      {},
      '',
      '/resumes/sample.pdf',
      'not a URL',
      signed + 'b'.repeat(8192),
      signed.replace('https:', 'http:'),
      signed.replace(host, host + ':444'),
      signed.replace(host, 'guest:visitor-marker@' + host),
      signed + '#fragment',
      signed.replace(host, host + '.invalid'),
      signed.replace(host, 'assets.naufalrf.net'),
      signed.replace('sample-bucket.', ''),
      signed.replace('a'.repeat(32), 'x'.repeat(32)),
      signed.replace('/resumes/', '/projects/'),
      signed.replace('/resumes/', '/resumes/extra/'),
      signed.replace('.pdf', '.pdf.html'),
      signed.replace('.pdf', '.png'),
      object,
      object + '?X-Amz-Signature=',
      ...['%2F', '%5c', '%00', '%2e'].map((code) => signed.replace('%20', code)),
    ]) {
      mock.admin = () => profileResponse(value);
      assert.equal((await call()).status, 503);
      assert.equal(calls.length, 1);
    }
  }
);

check(
  'CV rejects redirects, non-PDF payloads and interrupted requests without reflecting upstream errors',
  async (mock, call, calls) => {
    for (const source of ['admin', 'storage']) {
      const normal = mock[source];
      const failures = [
        [() => Promise.reject(new Error(signed)), 502],
        [() => Promise.reject(new DOMException(signed, 'TimeoutError')), 504],
        [() => Response.redirect(signed), source === 'admin' ? 502 : 503],
      ];
      for (const [reply, status] of failures) {
        mock[source] = reply;
        assert.equal((await call()).status, status);
        assert.equal(calls.length, source === 'admin' ? 1 : 2);
      }
      mock[source] = normal;
    }
    for (const type of ['text/html', 'application/pdf+xml', 'application/octet-stream', '']) {
      mock.storage = () =>
        new Response(signed, { headers: { ...privateHeaders, 'Content-Type': type } });
      assert.equal((await call()).status, 503);
    }
    mock.storage = () => pdf(bytes, 403);
    assert.equal((await call()).status, 503);
    mock.admin = () => new Response(signed);
    assert.equal((await call()).status, 502);
    assert.equal(calls.length, 1);
  }
);

check(
  'CV never forwards private data in malformed object size or range metadata',
  async (mock, call) => {
    mock.storage = () => pdf(bytes, 200, { 'Content-Length': signed, 'Content-Range': signed });
    const full = await call();
    assert.equal(full.status, 200);
    assert.deepEqual(full.body, bytes);
    assert.ok(!full.headers.has('content-length') && !full.headers.has('content-range'));
    for (const span of [signed, 'bytes */32', 'bytes 0-3/*', '']) {
      mock.storage = () => pdf(bytes.slice(0, 4), 206, span ? { 'Content-Range': span } : {});
      const partial = await call('/cv', { headers: { range: 'bytes=0-3' } });
      assert.equal(partial.status, 503);
      assert.ok(!partial.headers.has('content-range'));
    }
  }
);

check(
  'Public About exposes profile data without the temporary CV link',
  async (mock, call, calls) => {
    const { status, text } = await call('/api/about', { headers: injected });
    assert.equal(status, 200);
    assert.deepEqual(JSON.parse(text), { success: true, data: profile });
    assert.equal(calls.length, 1);
    for (const code of [200, 404, 503]) {
      mock.admin = () =>
        Response.json(
          { success: false, error: { message: signed }, data: { resumeUrl: signed } },
          { status: code, headers: privateHeaders }
        );
      assert.equal((await call()).status, 503);
      assert.equal(calls.length, 1);
      assert.equal((await call('/api/about')).status, code === 404 ? 404 : 502);
      assert.equal(calls.length, 1);
    }
    for (const data of [null, signed, [{ resumeUrl: signed }]]) {
      mock.admin = () => Response.json({ success: true, data });
      assert.equal((await call('/api/about')).status, 502);
      assert.equal(calls.length, 1);
    }
  }
);
