import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from './worker.mjs';

const site = 'https://3d.naufalrf.net',
  admin = 'https://admin.naufalrf.net',
  base = admin + '/api/v1/public/';
const local = 'http://127.0.0.1:4430';
const env = {
  PUBLIC_SITE_URL: site,
  ADMIN_API_URL: admin,
  ENABLE_WRITES: 'true',
  PUBLIC_TURNSTILE_SITE_KEY: 'synthetic-site-key',
  PUBLIC_CURSOR_WS_URL: 'wss://admin.naufalrf.net/presence/ws',
};
const bearer = 'synthetic-signed-guestbook-bearer';
const email = 'synthetic@example.invalid';
const contact = { email, name: 'Test', message: 'Test message', turnstileToken: 'captcha' };
const entry = { message: 'Visitor entry', turnstileToken: 'captcha' };
const confirmation = { sessionId: 'session', actionId: 'action', confirm: false };
const injected = {
  authorization: 'Bearer secret',
  cookie: 'private=cookie',
  referer: site + '/?guestbook_token=' + bearer,
  'x-forwarded-for': '192.0.2.66',
  'x-real-ip': '192.0.2.67',
  'x-service-token': 'private',
  'x-portfolio-timezone': 'spoofed',
};
const ok = (data) => Response.json({ success: true, data });

function check(name, scenario) {
  test(name, async () => {
    const original = globalThis.fetch;
    const mock = { calls: [], reply: () => ok({ id: 'synthetic-user' }) };
    globalThis.fetch = async (url, options) => {
      mock.calls.push({ url, ...options, body: options.body && JSON.parse(options.body) });
      return mock.reply();
    };
    try {
      await scenario(mock);
    } finally {
      globalThis.fetch = original;
    }
  });
}

function call(path, { host = site, vars = {}, method = 'GET', headers = {}, body, ip } = {}) {
  const request = new Request(host + path, { method, headers, body });
  if (ip) {
    Object.defineProperty(request, 'cf', { value: {} });
    request.headers.set('cf-connecting-ip', ip);
  }
  return worker.fetch(request, { ...env, ...vars });
}
function post(path, body, options = {}) {
  return call(path, {
    ...options,
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: {
      origin: site,
      'content-type': 'application/json; charset=utf-8',
      ...options.headers,
    },
  });
}
const session = async (options) => (await call('/api/session', options)).json();
check(
  'session distinguishes preview reads, exact write gates and allowed presence hosts',
  async (mock) => {
    assert.deepEqual(await session(), {
      live: true,
      reads: true,
      signed: false,
      guestbookReady: true,
      siteKey: env.PUBLIC_TURNSTILE_SITE_KEY,
      socket: env.PUBLIC_CURSOR_WS_URL,
    });
    const localVars = {
      ADMIN_API_URL: 'http://localhost:3001',
      PUBLIC_CURSOR_WS_URL: 'ws://127.0.0.1:8787/ws',
    };
    const preview = await session({ host: local, vars: localVars });
    assert.ok(preview.reads && !preview.live && !preview.guestbookReady);
    assert.equal(preview.socket, localVars.PUBLIC_CURSOR_WS_URL);
    for (const host of [
      local,
      'https://naufalrf-3d.pages.dev',
      'https://branch.naufalrf-3d.pages.dev',
    ]) {
      const alias = await session({ host });
      assert.equal(alias.socket, '');
      assert.equal(alias.siteKey, '');
      assert.ok(alias.reads && !alias.live);
    }
    assert.equal((await session({ vars: localVars })).socket, '');
    for (const value of [
      'ws://127.0.0.1:99999/ws',
      'ws://127.0.0.1:8787/ws?q=1',
      'wss://invalid.test/ws',
      'wss://admin.naufalrf.net/presence/ws#x',
    ]) {
      assert.equal(
        (await session({ host: local, vars: { PUBLIC_CURSOR_WS_URL: value } })).socket,
        ''
      );
    }
    for (const vars of [
      { ENABLE_WRITES: true },
      { PUBLIC_SITE_URL: site + '/' },
      { ADMIN_API_URL: admin + '@invalid.test' },
      { ADMIN_API_URL: '' },
    ])
      assert.equal((await session({ vars })).live, false);
    assert.equal(
      (await session({ vars: { PUBLIC_TURNSTILE_SITE_KEY: '' } })).guestbookReady,
      false
    );
    assert.equal(mock.calls.length, 0);
  }
);

check(
  'read routes preserve JSON envelopes and strip credentials, referrer and spoofed address chains',
  async (mock) => {
    const body = { success: true, data: { example: 'public' } };
    mock.reply = () =>
      Response.json(body, {
        headers: {
          'Set-Cookie': 'private=abc',
          'X-Internal': 'hidden',
          'Access-Control-Allow-Origin': '*',
        },
      });
    for (const route of [
      'about',
      'projects',
      'projects/ink-board',
      'blogs',
      'achievements',
      'bookings/available?days=21',
    ]) {
      const response = await call('/api/' + route, { headers: injected, ip: '192.0.2.10' });
      assert.deepEqual(await response.json(), body);
      for (const h of ['set-cookie', 'x-internal', 'access-control-allow-origin'])
        assert.equal(response.headers.get(h), null);
      assert.match(response.headers.get('cache-control'), /no-store/);
      const sent = mock.calls.at(-1);
      const query = ['blogs', 'achievements'].includes(route) ? '?limit=50' : '';
      assert.equal(sent.url, base + route + query);
      assert.equal(sent.method, 'GET');
      assert.equal(sent.redirect, 'manual');
      assert.equal(sent.headers.get('x-forwarded-for'), '192.0.2.10');
      for (const h of Object.keys(injected))
        if (h !== 'x-forwarded-for') assert.equal(sent.headers.get(h), null);
    }
    await call('/api/about', {
      host: local,
      vars: { ADMIN_API_URL: 'http://127.0.0.1:9999' },
      headers: { 'cf-connecting-ip': '192.0.2.77' },
    });
    assert.equal(mock.calls.at(-1).url, 'http://127.0.0.1:9999/api/v1/public/about');
    assert.equal(mock.calls.at(-1).headers.get('x-forwarded-for'), null);
    mock.reply = () =>
      Response.json({ success: false, error: { message: 'Not found' } }, { status: 404 });
    assert.equal((await call('/api/projects/missing')).status, 404);
  }
);

check(
  'unexpected APIs, methods, guestbook identity fields and query injection never reach Admin',
  async (mock) => {
    for (const path of [
      '/api',
      '/api/analytics',
      '/api/auth/sync',
      '/api/auth/guestbook-start?callbackUrl=//invalid.test',
      '/api/about?x=1',
      '/api/session?x=1',
      '/api/projects?limit=3',
      '/api/bookings/available?days=21&days=15',
      '/api/bookings/available?days=14',
      '/api/projects/%2fadmin',
      '/api/projects/a/b',
      '/api/projects/a%3Fb',
      '/api/__proto__',
    ]) {
      assert.ok((await call(path)).status >= 400, path);
    }
    for (const data of [
      { guestbookToken: bearer },
      { email },
      { user: { id: 'one' } },
      { name: 'Test' },
      { userId: 'user' },
    ]) {
      assert.equal((await post('/api/guestbook', { ...entry, ...data })).status, 400);
    }
    assert.equal((await post('/api/guestbook', entry)).status, 401);
    assert.equal((await post('/api/analytics', {})).status, 400);
    assert.equal((await call('/api/about', { method: 'DELETE' })).status, 404);
    assert.equal((await call('/api/about', { vars: { ADMIN_API_URL: '' } })).status, 503);
    assert.equal(mock.calls.length, 0);
  }
);

check(
  'only same-origin opt-in JSON writes with explicit form verification are forwarded',
  async (mock) => {
    for (const opts of [
      { host: local },
      { host: 'https://preview.pages.dev' },
      { vars: { ENABLE_WRITES: 'false' } },
      { vars: { PUBLIC_SITE_URL: 'https://naufalrf.net' } },
      { headers: { origin: 'null' } },
      { headers: { origin: site + '.invalid.test' } },
    ]) {
      assert.equal((await post('/api/contact', contact, opts)).status, 403);
    }
    assert.equal((await call('/api/contact', { method: 'POST', body: '{}' })).status, 403);
    assert.equal(
      (await post('/api/contact', contact, { headers: { 'content-type': 'text/plain' } })).status,
      415
    );
    for (const data of [
      '[1]',
      '{bad',
      null,
      { ...contact, turnstileToken: ' ' },
      { ...contact, timezone: 'Invalid/Zone' },
      { ...contact, timezone: 'UTC\r\nX-Injected: yes' },
      { ...contact, extra: 'x' },
    ]) {
      assert.equal((await post('/api/contact', data)).status, 400);
    }
    for (const [route, data] of [
      ['contact', contact],
      ['bookings', { slotId: 'a', name: 'Test', email, turnstileToken: 'captcha' }],
    ]) {
      assert.equal(
        (await post('/api/' + route, data, { vars: { PUBLIC_TURNSTILE_SITE_KEY: '' } })).status,
        503
      );
      assert.equal(
        (await post('/api/' + route, { ...data, turnstileToken: undefined })).status,
        400
      );
    }
    assert.equal(mock.calls.length, 0);
  }
);

check(
  'contact and booking forward visitor timezone, allowlisted data and original conflict status',
  async (mock) => {
    for (const [route, source, data] of [
      ['contact', '/contact', { ...contact, subject: 'Question' }],
      [
        'bookings',
        '/contact/meeting',
        {
          slotId: 'open',
          name: 'Test',
          email,
          phone: '000',
          notes: 'Hello',
          turnstileToken: 'captcha',
        },
      ],
    ]) {
      const body = { ...data, timezone: 'America/Denver' };
      mock.reply = () =>
        Response.json(
          { success: false, error: { message: 'Slot already claimed.' } },
          { status: 409 }
        );
      const response = await post('/api/' + route, body, { headers: injected, ip: '2001:db8::1' });
      assert.equal(response.status, 409);
      assert.equal((await response.json()).error.message, 'Slot already claimed.');
      const sent = mock.calls.at(-1);
      assert.equal(sent.url, base + route);
      assert.deepEqual(sent.body, body);
      assert.equal(sent.headers.get('x-portfolio-source-app'), '3d-astro');
      assert.equal(sent.headers.get('x-portfolio-source-path'), source);
      assert.equal(sent.headers.get('x-portfolio-timezone'), body.timezone);
      assert.equal(sent.headers.get('x-forwarded-for'), '2001:db8::1');
      for (const h of ['referer', 'cookie', 'authorization', 'x-service-token'])
        assert.equal(sent.headers.get(h), null);
    }
  }
);

check(
  'chat and confirmation have separate bounds, allow explicit rejection and throttle spoofed chains',
  async (mock) => {
    for (const [path, body, limit] of [
      ['rag/chat', { message: 'Hello', sessionId: 'session' }, 12],
      ['rag/chat/confirm', confirmation, 6],
    ]) {
      const answer = { message: 'Hello', success: true };
      mock.reply = () => Response.json(answer);
      for (let n = 0; n <= limit; n++) {
        const response = await post(
          '/api/' + path,
          { ...body, timezone: 'Asia/Jakarta' },
          { ip: '192.0.2.15', headers: { 'x-forwarded-for': '192.0.2.' + n } }
        );
        assert.equal(response.status, n === limit ? 429 : 200);
        assert.equal(response.headers.get('x-ratelimit-limit'), String(limit));
        if (n < limit) {
          assert.deepEqual(await response.json(), answer);
          assert.deepEqual(mock.calls.at(-1).body, body);
          assert.equal(mock.calls.at(-1).url, base + path);
        } else assert.ok(Number(response.headers.get('retry-after')) > 0);
      }
    }
    assert.equal(mock.calls.length, 18);
    const ip = '192.0.2.16';
    assert.equal(
      (await post('/api/rag/chat/confirm', { ...confirmation, confirm: 'false' }, { ip })).status,
      400
    );
    assert.equal((await post('/api/rag/chat', { message: 'x'.repeat(17000) }, { ip })).status, 413);
    assert.equal((await post('/api/rag/chat', { message: 'Hello' }, { ip })).status, 200);
  }
);

check('guestbook reads expose only public fields and mask upstream failures', async (mock) => {
  const row = {
    id: 'one',
    message: 'Hello',
    createdAt: '2026-12-25T01:00:00Z',
    user: { name: 'Guest', image: 'https://lh3.googleusercontent.com/a/example' },
  };
  mock.reply = () =>
    Response.json({
      success: true,
      data: {
        entries: [
          { ...row, authorId: 'internal', user: { ...row.user, email } },
          { ...row, id: 'two', user: { name: 'Guest', image: row.user.image + '?secret=test' } },
        ],
        token: bearer,
      },
    });
  const wall = await call('/api/guestbook', { headers: injected });
  assert.deepEqual(await wall.json(), {
    success: true,
    data: { entries: [row, { ...row, id: 'two', user: { name: 'Guest', image: null } }] },
  });
  assert.equal(mock.calls[0].url, base + 'guestbook');
  assert.equal(mock.calls[0].method, 'GET');
  for (const header of Object.keys(injected)) assert.equal(mock.calls[0].headers.get(header), null);
  for (const status of [200, 503]) {
    mock.reply = () => Response.json({ success: false, error: { message: email } }, { status });
    const failure = await call('/api/guestbook');
    assert.equal(failure.status, status === 200 ? 502 : status);
    assert.ok(!(await failure.text()).includes(email));
  }
});

check('guestbook only accepts GET and POST', async (mock) => {
  for (const method of ['PUT', 'PATCH', 'DELETE']) {
    const response = await call('/api/guestbook', {
      method,
      body: JSON.stringify(entry),
      headers: {
        ...injected,
        origin: site,
        'content-type': 'application/json',
        cookie: '__Host-nau-session=synthetic',
      },
    });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET, POST');
    assert.equal(response.headers.has('set-cookie'), false);
  }
  assert.equal((await post('/api/auth/logout', {})).status, 404);
  assert.equal(mock.calls.length, 0);
});

check(
  'legacy guestbook links strip callback data and never initiate sign-in or sync',
  async (mock) => {
    for (const path of [
      '/api/auth/callback?guestbook_token=' +
        bearer +
        '&guestbook_email=' +
        email +
        '&state=synthetic',
      '/api/auth/callback?guestbook_token=first&guestbook_token=second&returnTo=https://invalid.test/',
    ]) {
      const response = await call(path, { headers: injected });
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('location'), site + '/guestbook');
      assert.equal(response.headers.has('set-cookie'), false);
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
      assert.match(response.headers.get('cache-control'), /no-store/);
      assert.equal(await response.text(), '');
    }
    assert.equal(mock.calls.length, 0);
  }
);

const sessionName = '__Host-nau-gb-session';
const flowName = '__Host-nau-gb-flow';
const grant = 'header.signed.fixture';
const profile = {
  id: 'other-field',
  email,
  name: 'Test',
  image: 'https://lh3.googleusercontent.com/a/face',
};
const signedIn = { headers: { cookie: sessionName + '=' + grant } };
const sameSiteStart = { headers: { 'Sec-Fetch-Site': 'same-origin' } };
const start = '/api/auth/guestbook-start';

check('login redirects only a same-origin visitor with Turnstile and live writes', async (mock) => {
  for (const options of [
    {},
    { headers: { 'Sec-Fetch-Site': 'same-site' } },
    { headers: { 'Sec-Fetch-Site': 'cross-site' } },
    { ...sameSiteStart, host: local },
    { ...sameSiteStart, vars: { ENABLE_WRITES: 'false' } },
    { ...sameSiteStart, vars: { PUBLIC_TURNSTILE_SITE_KEY: '' } },
  ]) {
    const result = await call(start, options);
    assert.equal(result.status, 403);
    assert.equal(result.headers.has('set-cookie'), false);
  }
  const result = await call(start, sameSiteStart);
  assert.equal(result.status, 302);
  const location = new URL(result.headers.get('location'));
  assert.equal(location.origin + location.pathname, admin + '/public-auth/signin');
  const callback = new URL(location.searchParams.get('callbackUrl'), admin);
  assert.equal(callback.origin + callback.pathname, base + 'auth/3d');
  const proof = result.headers.get('set-cookie');
  assert.match(proof, /; Path=\/; Max-Age=600; Secure; HttpOnly; SameSite=Lax$/);
  const cookie = proof.split(';')[0];
  assert.ok(cookie.startsWith(flowName + '='));
  const [state, verifier] = cookie.split('=')[1].split('.');
  assert.match(state, /^[\w-]{43}$/);
  assert.equal(callback.searchParams.get('state'), state);
  assert.equal(callback.searchParams.get('code_challenge_method'), 'S256');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  assert.equal(
    callback.searchParams.get('code_challenge'),
    Buffer.from(digest).toString('base64url')
  );
  assert.ok(!location.href.includes(verifier));
  const code = 'c'.repeat(43);
  const path = '/api/auth/callback?code=' + code + '&state=' + state;
  for (const [url, binding] of [
    ['/api/auth/callback', cookie],
    [path, ''],
    [path, cookie + '; ' + cookie],
    [path, cookie + '.extra'],
    [path, flowName + '=' + code + '.' + verifier],
    [path + '&state=' + state, cookie],
    [path + '&next=https://invalid.test', cookie],
  ]) {
    const blocked = await call(url, { headers: { cookie: binding } });
    assert.equal(blocked.headers.get('location'), site + '/auth/error');
    assert.equal(blocked.headers.has('set-cookie'), false);
  }
  assert.equal(mock.calls.length, 0);
  const expiresAt = Math.floor(Date.now() / 1000) + 900000;
  mock.reply = () => ok({ token: grant, expiresAt, ...profile });
  const response = await call(path, { headers: { ...injected, cookie } });
  assert.equal(mock.calls.length, 1);
  const [exchange] = mock.calls;
  assert.equal(exchange.url, base + 'auth/3d');
  assert.deepEqual(exchange.body, { code, state, verifier });
  assert.equal(exchange.headers.get('origin'), null);
  for (const key of Object.keys(injected)) assert.equal(exchange.headers.get(key), null);
  assert.equal(response.headers.get('location'), site + '/guestbook');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.match(response.headers.get('cache-control'), /no-store/);
  const cookies = response.headers.getSetCookie();
  assert.ok(
    cookies.some((value) => value.startsWith(flowName + '=;') && value.includes('Max-Age=0'))
  );
  assert.ok(
    cookies.some(
      (value) =>
        value ===
        sessionName + '=' + grant + '; Path=/; Max-Age=604800; Secure; HttpOnly; SameSite=Lax'
    )
  );
  assert.equal(await response.text(), '');
  for (const fail of [
    () => ok({ token: 'invalid', expiresAt }),
    () => ok({ token: grant, expiresAt: 1 }),
    () => Response.json({ success: false }, { status: 401 }),
    () => {
      throw new Error('offline');
    },
  ]) {
    mock.reply = fail;
    const denied = await call(path, { headers: { cookie } });
    assert.equal(denied.headers.get('location'), site + '/auth/error');
    assert.ok(!denied.headers.get('set-cookie').includes(sessionName));
  }
});

check(
  'only the Admin verified profile reaches the signer UI and logout checks origin',
  async (mock) => {
    const path = '/api/guestbook/session';
    for (const options of [
      {},
      { headers: { cookie: sessionName + '=invalid' } },
      { ...signedIn, host: local },
    ]) {
      assert.deepEqual(await (await call(path, options)).json(), { signed: false });
    }
    assert.equal(mock.calls.length, 0);
    mock.reply = () => ok(profile);
    const response = await call(path, signedIn);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.deepEqual(await response.json(), {
      signed: true,
      name: profile.name,
      image: profile.image,
    });
    assert.equal(mock.calls[0].url, base + 'auth/sync');
    assert.deepEqual(mock.calls[0].body, { guestbookToken: grant });
    mock.reply = () => ok({ ...profile, image: 'https://invalid.test/a/private' });
    assert.equal((await (await call(path, signedIn)).json()).image, null);
    mock.reply = () => Response.json({ success: false }, { status: 401 });
    const expired = await call(path, signedIn);
    assert.deepEqual(await expired.json(), { signed: false });
    assert.match(expired.headers.get('set-cookie'), /Max-Age=0/);
    const logout = '/api/auth/guestbook-logout';
    const rejected = await post(logout, {}, { headers: { origin: 'https://invalid.test' } });
    assert.equal(rejected.status, 403);
    assert.equal(rejected.headers.has('set-cookie'), false);
    const cleared = await post(logout, {}, signedIn);
    assert.deepEqual(await cleared.json(), { signed: false });
    assert.equal(cleared.headers.getSetCookie().filter((s) => s.includes('Max-Age=0')).length, 2);
  }
);

check(
  'posting enforces origin, signed cookie, limits and a challenge, with no upstream PII',
  async (mock) => {
    const path = '/api/guestbook';
    for (const [body, options, status] of [
      [entry, {}, 401],
      [entry, { ...signedIn, host: local }, 403],
      [entry, { ...signedIn, vars: { PUBLIC_TURNSTILE_SITE_KEY: '' } }, 503],
      [entry, { headers: { ...signedIn.headers, origin: admin } }, 403],
      [{ message: 'hi' }, signedIn, 400],
      [{ ...entry, guestbookToken: grant }, signedIn, 400],
      [{ ...entry, message: 'a'.repeat(501) }, signedIn, 400],
      [{ ...entry, turnstileToken: 'a'.repeat(2049) }, signedIn, 400],
    ])
      assert.equal((await post(path, body, options)).status, status);
    assert.equal(mock.calls.length, 0);
    mock.reply = () => ok(profile);
    const response = await post(
      path,
      { ...entry, message: '  ' + entry.message + ' ', timezone: 'Asia/Jakarta' },
      signedIn
    );
    assert.deepEqual(await response.json(), { success: true });
    assert.equal(mock.calls[0].url, base + 'guestbook');
    assert.deepEqual(mock.calls[0].body, { ...entry, guestbookToken: grant });
    assert.equal(mock.calls[0].headers.get('cookie'), null);
    for (const [upstream, status] of [
      [401, 401],
      [429, 429],
      [400, 400],
      [403, 400],
      [500, 503],
      [200, 503],
    ]) {
      mock.reply = () =>
        Response.json({ success: false, error: { message: email } }, { status: upstream });
      const denied = await post(path, entry, signedIn);
      assert.equal(denied.status, status);
      assert.ok(!(await denied.text()).includes(email));
      assert.equal(denied.headers.has('set-cookie'), status === 401);
    }
  }
);

check('chat never exposes a guestbook action or requests a login token', async (mock) => {
  for (const reply of [
    { message: 'Please sign in.', metadata: { workflow: 'agentic', intent: 'submit_guestbook' } },
    { message: 'I need a guestbook token.' },
    {
      message: 'Ready to post',
      pendingAction: { tool: 'submit_guestbook', actionId: 'private-action' },
    },
  ]) {
    mock.reply = () => Response.json({ sessionId: 'chat', ...reply });
    const response = await post('/api/rag/chat', { message: 'Show guestbook' });
    const data = await response.json();
    assert.equal(data.sessionId, 'chat');
    assert.equal(data.pendingAction, undefined);
    assert.match(data.message, /public note/i);
    assert.doesNotMatch(JSON.stringify(data), /private-action|token/i);
    assert.equal(data.suggestedActions[0].target, '/guestbook');
  }
  assert.ok(mock.calls.every(({ url }) => url === base + 'rag/chat'));
});

check(
  'asset requests never receive callback fields or cookies, including malformed callbacks',
  async (mock) => {
    const seen = [];
    const vars = {
      ASSETS: {
        fetch(request) {
          seen.push(request);
          return new Response('asset');
        },
      },
    };
    for (const path of [
      '/?guestbook_token=' + bearer,
      '/guestbook?guestbook_email=' + email,
      '/about?g%75estbook_sync=1&x=1',
      '//invalid.test/?guestbook_Name=Test',
    ]) {
      const response = await call(path, { vars, headers: injected });
      const destination = new URL(response.headers.get('location'));
      assert.equal(destination.origin, site);
      assert.equal(destination.search, '');
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    }
    assert.equal(seen.length, 0);
    assert.equal(
      await (await call('/assets/scene.js', { vars, headers: injected })).text(),
      'asset'
    );
    for (const key of Object.keys(injected)) assert.equal(seen[0].headers.get(key), null);
    const offsite = { ASSETS: { fetch: () => Response.redirect('https://invalid.test') } };
    assert.equal((await call('/about', { vars: offsite })).status, 502);
    assert.equal(mock.calls.length, 0);
  }
);

check(
  'timeouts and malformed or redirecting upstream replies do not reflect private details',
  async (mock) => {
    const delays = [];
    const timer = globalThis.setTimeout;
    try {
      globalThis.setTimeout = (cb, ms, ...args) => {
        delays.push(ms);
        return timer(cb, ms, ...args);
      };
      mock.reply = () => {
        throw new DOMException(bearer, 'AbortError');
      };
      for (const response of [
        await call('/api/about'),
        await post('/api/rag/chat', { message: 'Test' }, { ip: '192.0.2.80' }),
      ]) {
        assert.equal(response.status, 504);
        assert.ok(!(await response.text()).includes(bearer));
      }
    } finally {
      globalThis.setTimeout = timer;
    }
    assert.ok(delays.includes(5000) && delays.includes(75000));
    for (const reply of [
      () => new Response('invalid ' + bearer),
      () => Response.redirect('https://invalid.test'),
      () => {
        throw new Error(bearer);
      },
    ]) {
      mock.reply = reply;
      const response = await call('/api/projects');
      assert.equal(response.status, 502);
      assert.ok(!(await response.text()).includes(bearer));
    }
  }
);

check('Pages routes isolate build files and preserve HTML 404 status', async (mock) => {
  const vars = {
    ASSETS: {
      fetch: () =>
        new Response('<!doctype html>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }),
    },
  };
  for (const path of [
    '/',
    '/projects/demo',
    '/about/',
    '/guestbook',
    '/contact/meeting',
    '/playground',
    '/ngl',
    '/links',
  ]) {
    const response = await call(path, { vars });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
  }
  for (const legacy of ['knot', 'report', 'sensor', 'dots', 'ink-knot']) {
    const target = legacy === 'ink-knot' ? '/publications' : '/playground';
    const response = await call(target + '/' + legacy, { vars });
    assert.equal(response.status, 302);
    assert.equal(
      new URL(response.headers.get('location'), 'https://3d.naufalrf.net').pathname,
      target
    );
  }
  for (const path of ['/404', '/missing', '/auth/fake', '/playground/unknown']) {
    const response = await call(path, { vars });
    assert.equal(response.status, 404, path);
    assert.equal(await response.text(), '<!doctype html>');
  }
  for (const path of [
    '/_worker.js',
    '/.env',
    '/wrangler.toml',
    '/astro.config.mjs',
    '/package.json',
  ]) {
    const response = await call(path, { vars });
    assert.equal(response.status, 404, path);
    assert.equal(response.headers.get('Content-Type').split(';')[0], 'application/json');
  }
  assert.equal(mock.calls.length, 0);
});

check(
  'Only production content pages are indexable and only loopback can use a local socket',
  async (mock) => {
    const vars = {
      ASSETS: {
        fetch: () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }),
      },
    };
    for (const [host, path, indexable] of [
      [site, '/', true],
      [site, '/about', true],
      [site, '/chat', false],
      [site, '/ngl', false],
      [site, '/auth/sign-in', false],
      [site, '/404', false],
      [site, '/missing', false],
      [local, '/about', false],
      ['https://preview.invalid', '/about', false],
    ]) {
      const { headers } = await call(path, { host, vars });
      assert.equal(headers.get('x-robots-tag'), indexable ? null : 'noindex', host + path);
      assert.equal(headers.get('x-content-type-options'), 'nosniff');
      assert.equal(headers.get('referrer-policy'), 'no-referrer');
      assert.match(headers.get('cache-control'), /\bno-transform\b/);
      const policy = headers.get('content-security-policy').split(/;\s*/);
      for (const directive of [
        "default-src 'self'",
        "base-uri 'none'",
        "object-src 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ]) {
        assert.ok(policy.includes(directive), directive);
      }
      const scripts = policy.find((line) => line.startsWith('script-src '));
      assert.equal(scripts, "script-src 'self' https://challenges.cloudflare.com");
      const connections = policy.find((line) => line.startsWith('connect-src '));
      assert.ok(connections.includes('wss://admin.naufalrf.net'));
      assert.equal(connections.includes('ws://127.0.0.1:'), host === local);
    }
    assert.equal(mock.calls.length, 0);
  }
);

check(
  'Legacy redirects are local and directory resolution keeps the browser URL clean',
  async (mock) => {
    const assets = [];
    const vars = {
      ASSETS: {
        fetch(request) {
          assets.push(request);
          return new Response(null);
        },
      },
    };
    for (const [path, expected] of [
      ['/index.html', '/'],
      ['/ai-chatbot', '/chat'],
      ['/auth/signin/', '/auth/sign-in'],
      ['/blogs', '/publications'],
    ]) {
      const response = await call(path + '?next=https://example.invalid', { vars });
      assert.equal(response.status, 302, path);
      assert.equal(response.headers.get('location'), site + expected);
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    }
    assert.equal(assets.length, 0);
    for (const path of ['/about', '/about/']) {
      const headers = { ...injected, accept: 'text/html', 'if-none-match': '"cached"' };
      const response = await call(path + '?via=external', { method: 'HEAD', headers, vars });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('location'), null);
      const request = assets.at(-1);
      assert.equal(request.url, site + '/about/');
      assert.equal(request.method, 'HEAD');
      assert.equal(request.headers.get('accept'), 'text/html');
      assert.equal(request.headers.get('if-none-match'), '"cached"');
      for (const name of Object.keys(injected)) assert.equal(request.headers.get(name), null);
    }
    assert.equal((await call('/about', { method: 'POST', vars })).status, 405);
    assert.equal(assets.length, 2);
    assert.equal(mock.calls.length, 0);
  }
);

check(
  'analytics allows only fixed page labels and actions, even for forged callers',
  async (mock) => {
    for (const bad of [
      { page: '/guestbook?guestbook_token=' + bearer, action: 'view' },
      { page: '/auth/sign-in', action: 'view' },
      { page: '/projects/' + bearer, action: 'view' },
      { page: '/', action: 'view', url: email },
      { page: '/contact', action: email },
      { page: '/', action: 'view', data: { token: bearer } },
    ])
      assert.equal((await post('/api/analytics', bad)).status, 400);
    assert.equal(mock.calls.length, 0);
    const response = await post(
      '/api/analytics',
      { page: '/projects/[slug]', action: 'view', timezone: 'Asia/Jakarta' },
      { headers: injected }
    );
    assert.equal(response.status, 200);
    const sent = mock.calls[0];
    assert.deepEqual(sent.body, {
      page: '/projects/[slug]',
      eventType: 'pageview',
      entityType: 'page',
    });
    assert.equal(sent.headers.get('referer'), null);
    assert.equal(sent.headers.get('x-portfolio-source-path'), '/projects/[slug]');
    assert.equal(sent.headers.get('x-portfolio-timezone'), 'Asia/Jakarta');
    assert.ok(!JSON.stringify(sent).includes(bearer));
  }
);

check('Links, profile and anonymous submissions only expose the public fields', async (mock) => {
  const privateLink = { platform: 'website', label: 'Chat', url: 'https://wa.me/00000000000' };
  const safe = { platform: 'github', label: 'GitHub', url: 'https://github.com/test' };
  mock.reply = () => ok({ socialLinks: [safe, privateLink] });
  const about = (await (await call('/api/about')).json()).data;
  assert.deepEqual(about.socialLinks, [{ platform: 'github', url: safe.url }]);
  mock.reply = () => ok([privateLink, safe]);
  const links = (await (await call('/api/links')).json()).data;
  assert.equal(links.length, 1);
  assert.equal(links[0].url, safe.url);
  mock.reply = () => ok({ success: true, content: 'not for browser' });
  const data = { content: '  anonymous  ', turnstileToken: 'captcha' };
  assert.equal((await post('/api/messages', { ...data, content: '  ' })).status, 400);
  assert.equal((await post('/api/messages', { ...data, email })).status, 400);
  const sent = await post('/api/messages', data);
  assert.deepEqual(await sent.json(), { success: true, data: { success: true } });
  assert.deepEqual(mock.calls.at(-1).body, { content: 'anonymous', turnstileToken: 'captcha' });
  assert.equal(mock.calls.at(-1).headers.get('x-portfolio-source-path'), '/ngl');
});
