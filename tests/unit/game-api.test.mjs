import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from './worker.mjs';

const site = 'https://3d.naufalrf.net';
const admin = 'https://admin.naufalrf.net';
const env = {
  PUBLIC_SITE_URL: site,
  ADMIN_API_URL: admin,
  ENABLE_WRITES: 'true',
  PUBLIC_TURNSTILE_SITE_KEY: 'synthetic-site-key',
};
const id = '168a6465-c88f-4e4b-9332-b78271f421bd';
const token = 't'.repeat(43);
const cookie = '__Host-nau-arcade=' + token;
const start = { game: 'rush', alias: '  Test   Pilot  ', turnstileToken: 'synthetic-challenge' };
const first = {
  id,
  game: 'rush',
  board: '101',
  lives: 3,
  score: 0,
  streak: 0,
  round: 0,
  done: false,
};
const input = { id, round: '0', moves: '101' };
const next = { ...first, board: '012', score: 600, streak: 3, round: 1 };
const ok = (data) => Response.json({ success: true, data });
let client = 130;

function check(name, run) {
  test(name, async () => {
    const original = globalThis.fetch;
    const ip = '192.0.2.' + client++;
    const mock = { calls: [], reply: () => ok({}) };
    globalThis.fetch = async (url, options) => {
      const request = new Request(url, options);
      mock.calls.push(request);
      return mock.reply(request);
    };
    function call(action, body, { headers, host = site, vars } = {}) {
      const request = new Request(host + '/api/games/' + action, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { origin: site, 'content-type': 'application/json', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });
      Object.defineProperty(request, 'cf', { value: {} });
      request.headers.set('cf-connecting-ip', ip);
      return worker.fetch(request, { ...env, ...vars });
    }
    try {
      await run(mock, call, ip);
    } finally {
      globalThis.fetch = original;
    }
  });
}

async function denied(response, status) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get('set-cookie'), null);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const text = await response.text();
  assert.equal(JSON.parse(text).success, false);
  assert.ok(!text.includes(token) && !text.includes('private-marker'));
}

check(
  'scoreboards expose only canonical aliases and bounded scores for each game',
  async (mock, call) => {
    for (const [game, max] of Object.entries({
      rush: 9000,
      echo: 5400,
      circuit: 6600,
      sprint: 21800,
    })) {
      mock.reply = () =>
        ok({
          leaders: [
            { alias: start.alias, score: max, id, token, email: 'private-marker' },
            { alias: 'Admin', score: 1 },
            { alias: '<b>Pilot</b>', score: 1 },
            { alias: 'Pilot', score: max + 1 },
            { alias: 'Pilot', score: 0 },
            { alias: 'Pilot', score: 0.5 },
            { alias: 'Pilot', score: '100' },
            null,
          ],
        });
      const response = await call(game, undefined, { headers: { cookie } });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('set-cookie'), null);
      assert.deepEqual(await response.json(), { leaders: [{ alias: 'Test Pilot', score: max }] });
      const request = mock.calls.at(-1);
      assert.equal(request.url, admin + '/api/v1/public/games/' + game);
      assert.equal(request.method, 'GET');
      assert.equal(request.headers.get('cookie'), null);
    }
    const leaders = Array.from({ length: 12 }, (_, i) => ({
      alias: 'Pilot ' + i,
      score: 1200 - i * 100,
    }));
    mock.reply = () => ok({ leaders });
    assert.deepEqual(await (await call('rush')).json(), { leaders: leaders.slice(0, 10) });
  }
);

check(
  'a start sets a host-only HttpOnly cookie and only the next Admin turn receives the token',
  async (mock, call, ip) => {
    const headers = {
      authorization: 'Bearer private-marker',
      cookie: 'guestbook=private-marker',
      'x-forwarded-for': '198.51.100.24',
      referer: site + '/?private-marker',
    };
    mock.reply = () => ok({ token, turn: { ...first, token }, private: 'private-marker' });
    const response = await call('start', { ...start, timezone: 'Asia/Jakarta' }, { headers });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { turn: first });
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(
      response.headers.get('set-cookie'),
      cookie + '; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax'
    );
    const request = mock.calls[0];
    assert.equal(request.url, admin + '/api/v1/public/games/start');
    assert.deepEqual(await request.json(), { ...start, alias: 'Test Pilot' });
    assert.equal(request.headers.get('x-portfolio-timezone'), 'Asia/Jakarta');
    mock.reply = () => ok({ turn: { ...next, token, extra: 'private-marker' }, token });
    const submitted = await call('turn', input, {
      headers: { ...headers, cookie: headers.cookie + '; ' + cookie },
    });
    assert.equal(submitted.status, 200);
    assert.equal(submitted.headers.get('set-cookie'), null);
    assert.deepEqual(await submitted.json(), { turn: next });
    assert.equal(mock.calls[1].url, admin + '/api/v1/public/games/turn');
    assert.deepEqual(await mock.calls[1].json(), { ...input, token });
    for (const upstream of mock.calls) {
      assert.equal(upstream.method, 'POST');
      assert.equal(upstream.redirect, 'manual');
      assert.equal(upstream.headers.get('x-portfolio-source-app'), '3d-astro');
      assert.equal(upstream.headers.get('x-portfolio-source-path'), '/playground');
      assert.equal(upstream.headers.get('x-forwarded-for'), ip);
      for (const key of ['cookie', 'referer', 'authorization', 'origin'])
        assert.equal(upstream.headers.get(key), null);
    }
  }
);

check(
  'only canonical live writes, supported games and expected methods can reach Admin',
  async (mock, call) => {
    await denied(await call('rush?token=test'), 400);
    await denied(await call('start?score=1', start), 400);
    await denied(await call('start'), 404);
    await denied(await call('constructor'), 404);
    await denied(await call('rush', start), 404);
    await denied(await call('rush', undefined, { vars: { ADMIN_API_URL: 'off' } }), 503);
    await denied(await call('start', start, { host: 'https://branch.pages.dev' }), 403);
    await denied(await call('start', start, { vars: { ENABLE_WRITES: 'false' } }), 403);
    await denied(
      await call('turn', input, { headers: { origin: 'https://other.example', cookie } }),
      403
    );
    await denied(await call('start', start, { headers: { origin: '' } }), 403);
    await denied(await call('start', start, { headers: { 'content-type': 'text/plain' } }), 415);
    await denied(await call('start', start, { vars: { PUBLIC_TURNSTILE_SITE_KEY: '' } }), 503);
    assert.equal(mock.calls.length, 0);
  }
);

check(
  'unexpected player identity, missing challenge and forged turns stop at the Worker',
  async (mock, call) => {
    for (const changes of [
      { alias: 'Ａｄｍｉｎ' },
      { alias: 'a'.repeat(19) },
      { alias: ['Test'] },
      { game: 'constructor' },
      { turnstileToken: ' ' },
      { turnstileToken: 't'.repeat(2049) },
      { score: 4000 },
    ])
      await denied(await call('start', { ...start, ...changes }), 400);
    await denied(await call('start', '{'), 400);
    await denied(await call('start', 'x'.repeat(16385)), 413);
    for (const value of ['', cookie + '; ' + cookie, cookie.slice(0, -1), 'nau-arcade=' + token]) {
      await denied(await call('turn', input, { headers: { cookie: value } }), 400);
    }
    for (const changes of [
      { id: 'bad' },
      { round: '8' },
      { round: 0 },
      { moves: '9' },
      { moves: '1'.repeat(13) },
      { token },
      { alias: 'Other' },
      { score: 99 },
      { lives: 3 },
      { game: 'rush' },
      { board: '101' },
    ])
      await denied(await call('turn', { ...input, ...changes }, { headers: { cookie } }), 400);
    assert.equal(mock.calls.length, 0);
  }
);

check(
  'per-client start and turn limits are independent and rejected requests never proxy',
  async (mock, call) => {
    mock.reply = (request) =>
      request.url.endsWith('/start') ? ok({ token, turn: first }) : ok({ turn: next });
    for (const [action, payload, limit] of [
      ['start', start, 10],
      ['turn', input, 60],
    ]) {
      const send = () => call(action, payload, { headers: { cookie } });
      const count = mock.calls.length;
      for (let i = 0; i < limit; i++) {
        const response = await send();
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('x-ratelimit-remaining'), String(limit - i - 1));
      }
      const limited = await send();
      await denied(limited, 429);
      assert.equal(limited.headers.get('x-ratelimit-limit'), String(limit));
      assert.ok(Number(limited.headers.get('retry-after')) > 0);
      assert.equal(mock.calls.length, count + limit);
    }
  }
);

check('malformed start responses cannot issue a browser session', async (mock, call) => {
  const data = { token, turn: first };
  mock.reply = () => Response.json({ success: 'false', data });
  await denied(await call('start', start), 503);
  for (const invalid of [
    { ...data, token: [token] },
    { ...data, token: 'invalid' },
    { token, turn: { ...first, id: [id] } },
    { token, turn: { ...first, game: ['rush'] } },
    { token, turn: { ...first, game: 'echo' } },
    { token, turn: { ...first, board: '888' } },
    { token, turn: { ...first, score: 100 } },
    { token, turn: { ...first, lives: 2 } },
    { token, turn: next },
  ]) {
    mock.reply = () => ok(invalid);
    await denied(await call('start', start), 503);
  }
});

check(
  'a turn must match the submitted run, next round, game board and terminal state',
  async (mock, call) => {
    const echo = { ...next, game: 'echo', board: '012', score: 450, streak: 0 };
    const sprint = { ...next, game: 'sprint', board: '130412', score: 1400, streak: 4 };
    const circuit = { ...next, game: 'circuit', board: '101001101', score: 900, streak: 0 };
    async function submit(turn, round = '0') {
      mock.reply = () => ok({ turn });
      return call('turn', { ...input, round }, { headers: { cookie } });
    }
    for (const turn of [
      next,
      echo,
      circuit,
      sprint,
      { ...next, lives: 0, score: 0, streak: 0, done: true, board: '' },
    ]) {
      assert.deepEqual(await (await submit(turn)).json(), { turn });
    }
    for (const turn of [
      { ...next, id: 'f486fca2-b7c1-46b4-b989-b30c637c9791' },
      { ...next, round: 2 },
      { ...next, score: 601 },
      { ...next, score: -1 },
      { ...next, score: 1.5 },
      { ...next, board: '101' },
      { ...next, lives: 0 },
      { ...next, done: true, board: '' },
      { ...echo, board: '1234' },
      { ...echo, board: '122' },
      { ...echo, streak: 1 },
      { ...sprint, score: 1401 },
      { ...sprint, board: '10314' },
      { ...sprint, board: '103146' },
      { ...sprint, board: '103186' },
      { ...sprint, board: '202140' },
      { ...sprint, board: '103421' },
      { ...sprint, board: '130312' },
      { ...sprint, streak: 5 },
      { ...circuit, board: '111111111' },
      { ...circuit, board: '012345678' },
      { ...circuit, board: '010' },
    ])
      await denied(await submit(turn), 503);
    for (const [template, score] of [
      [next, 9000],
      [echo, 5400],
      [circuit, 6600],
      [sprint, 21800],
    ]) {
      const final = { ...template, round: 8, score, board: '', done: true };
      assert.deepEqual(await (await submit(final, '7')).json(), { turn: final });
      await denied(await submit({ ...final, score: score + 1 }, '7'), 503);
      await denied(await submit({ ...final, done: false, board: template.board }, '7'), 503);
    }
  }
);

check(
  'upstream redirects, malformed JSON and failed authorization stay private',
  async (mock, call) => {
    for (const reply of [
      () => new Response('<html>private-marker</html>'),
      () => Response.json(null),
      () => Response.json([]),
      () => Response.redirect('https://example.invalid/private-marker'),
    ]) {
      mock.reply = reply;
      await denied(await call('rush'), 502);
    }
    mock.reply = () => ok({ leaders: 'private-marker' });
    await denied(await call('echo'), 503);
    mock.reply = () => {
      throw new DOMException('private-marker', 'TimeoutError');
    };
    await denied(await call('circuit'), 504);
    for (const status of [400, 401, 403, 409, 429, 500]) {
      mock.reply = () =>
        Response.json(
          { success: false, error: { message: 'private-marker' }, token },
          { status, headers: { 'set-cookie': 'private-marker=true' } }
        );
      await denied(
        await call('turn', input, { headers: { cookie } }),
        [401, 500].includes(status) ? 503 : status
      );
    }
  }
);

check(
  'browser transport limits game calls to same-origin endpoints and keeps the token out of script input',
  async (mock) => {
    const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
    const calls = [];
    const adminFetch = globalThis.fetch;
    let session;
    mock.reply = (request) => {
      if (request.method === 'GET') return ok({ leaders: [] });
      if (request.url.endsWith('/start')) return ok({ token, turn: first });
      return ok({ turn: next });
    };
    try {
      globalThis.location = new URL(site);
      globalThis.fetch = async (path, init) => {
        if (path.startsWith(admin + '/')) return adminFetch(path, init);
        calls.push({ path, ...init });
        const request = new Request(site + path, init);
        if (init.method === 'POST') request.headers.set('origin', site);
        if (session && init.credentials === 'same-origin') request.headers.set('cookie', session);
        const response = await worker.fetch(request, env);
        const issued = response.headers.get('set-cookie');
        if (issued) session = issued.split(';')[0];
        return response;
      };
      const { read, send } = await import('../../src/services/api.js?arcade-client');
      for (const game of ['rush', 'echo', 'circuit', 'sprint'])
        assert.deepEqual(await read('/games/' + game), { leaders: [] });
      assert.deepEqual(await send('/games/start', start), { turn: first });
      assert.deepEqual(await send('/games/turn', input), { turn: next });
      await assert.rejects(read('/games/rush?token=unsafe'), { status: 404 });
      await assert.rejects(send('/games/echo', input), { status: 404 });
      assert.deepEqual(
        calls.map((c) => c.path),
        [
          '/api/session',
          '/api/games/rush',
          '/api/games/echo',
          '/api/games/circuit',
          '/api/games/sprint',
          '/api/games/start',
          '/api/games/turn',
        ]
      );
      for (const request of calls) {
        assert.equal(request.credentials, 'same-origin');
        assert.equal(request.mode, 'same-origin');
        assert.equal(request.redirect, 'error');
        assert.equal(request.cache, 'no-store');
      }
      assert.deepEqual(JSON.parse(calls.at(-1).body), {
        ...input,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      assert.equal(mock.calls.length, 6);
      assert.deepEqual(await mock.calls.at(-1).json(), { ...input, token });
    } finally {
      if (location) Object.defineProperty(globalThis, 'location', location);
      else delete globalThis.location;
    }
  }
);
