// Run against the compiled Pages output without a server, credentials or network.
// --mobile exercises touch controls. JOURNEY_DIST overrides the build directory.
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, profile } from './browser.mjs';
import { checkPages } from './checks/pages.mjs';
import { checkSprint } from './checks/sprint.mjs';
import {
  boardFor,
  circuitDepth,
  evaluateTurn,
  rounds,
} from '../../packages/contracts/src/arcade.ts';
import { guestbookAuth } from './checks/guestbook-auth.mjs';

const site = 'https://3d.naufalrf.net';
const mobile = process.argv.includes('--mobile');
const admin = 'https://admin.naufalrf.net';
const apiRoot = admin + '/api/v1/public/';
const turnstile = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const avatar = 'https://lh3.googleusercontent.com/a/QA_portrait=s96-c';
const authorPhoto = 'https://lh3.googleusercontent.com/a-/QA_author=s96-c';
const author = 'Sam Example';
const submittedNote = 'From my rooftop <b>hello</b> & thanks';
const siteKey = 'synthetic-browser-test';
const sessionId = crypto.randomUUID(),
  actionId = crypto.randomUUID(),
  bearer = 'fixture-' + crypto.randomUUID();
const privateUser = 'case-private@example.invalid';
const visitor = 'visitor-fixture@example.invalid';
const phone = '+12025550162',
  notes = 'Private booking notes 392';
const contact = 'Contact text 651',
  anonymous = 'Anonymous content 482';
const wallText = 'Hello <em>city</em> from a visitor';
const serverPrivate = 'server-private-marker';
const privateValues = [
  privateUser,
  visitor,
  phone,
  notes,
  contact,
  anonymous,
  'Test Visitor',
  'Callback identity',
  serverPrivate,
  bearer,
  actionId,
  'guestbook_token',
  'guestbook_email',
  'guestbook_name',
  'guestbook_image',
  'guestbook_sync',
  'proof-',
];
const todayPlusThree = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(
  Date.now() + 3 * 86400000
);
const time = {
  id: 'fixture-slot',
  date: todayPlusThree,
  startTime: '11:00',
  endTime: '11:30',
  duration: 30,
};
const replacement = { ...time, id: 'fixture-replacement', startTime: '14:00', endTime: '14:30' };
const zone = 'America/New_York';
const counters = {};
let sessionOutage = false;
const analytics = [];
const entries = [
  {
    id: 'entry-a',
    message: wallText,
    createdAt: '2026-12-24T20:00:00Z',
    user: { name: 'QA Visitor', image: avatar },
  },
];
const arcadeToken = 'session_' + crypto.randomUUID().replaceAll('-', '') + '123';
const firstScores = Promise.withResolvers();
const firstArcadeProof = Promise.withResolvers();
let arcade, previousMoves;
const proofs = new Map();
const count = (name) => (counters[name] = (counters[name] || 0) + 1);
const auth = guestbookAuth({ site, admin, count, privateValues });
const sensitive = [sessionId, wallText, author, submittedNote];
const ok = (data) => Response.json({ success: true, data });
const failure = (status) =>
  Response.json({ success: false, error: { message: serverPrivate } }, { status });
function clean(value, where, extra = []) {
  const text = String(value);
  for (const marker of [...privateValues, ...extra]) {
    assert(
      !text.includes(marker) && !text.includes(encodeURIComponent(marker)),
      'Private value in ' + where
    );
  }
}
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.hdr': 'application/octet-stream',
  '.json': 'application/json',
  '.txt': 'text/plain',
};
async function localAssets(root) {
  const files = new Set(await readdir(root, { recursive: true }));
  return {
    async fetch(request) {
      const name = new URL(request.url).pathname.slice(1).replace(/\/$/, '');
      assert(!name.startsWith('_worker') && !name.includes('..'), 'Unexpected asset path');
      let file = name;
      if (!extname(name)) {
        file = [name + '/index.html', name + '.html', ...(name ? [] : ['index.html'])].find(
          (candidate) => files.has(candidate)
        );
      }
      if (!files.has(file) || !types[extname(file)]) return new Response(null, { status: 404 });
      const body = await readFile(join(root, file));
      return new Response(body, { headers: { 'content-type': types[extname(file)] } });
    },
  };
}

// Exact public Admin route fixtures. Each proof originates from a widget
// rendered by the browser and can be redeemed by its matching action once.
async function fakeAdmin(input, init) {
  const req = new Request(input, init);
  assert(req.url.startsWith(apiRoot), 'Unmocked Worker destination');
  assert.equal(req.headers.get('x-portfolio-source-app'), '3d-astro');
  for (const name of ['cookie', 'referer', 'authorization', 'x-service-token'])
    assert(!req.headers.has(name), 'Forwarded ' + name);
  const path = req.url.slice(apiRoot.length);
  const n = count(req.method + ' ' + path);
  if (req.method === 'GET') {
    switch (path) {
      case 'games/rush':
      case 'games/echo':
      case 'games/sprint':
        return ok({ leaders: [] });
      case 'games/circuit':
        if (n === 1) await firstScores.promise;
        return ok({ leaders: arcade?.done ? [{ alias: 'Test Pilot', score: arcade.score }] : [] });
      case 'about':
        return ok({
          socialLinks: [{ platform: 'github', url: 'https://github.com/fixture-user' }],
        });
      case 'projects':
        return ok({ projects: [] });
      case 'blogs?limit=50':
        return ok({
          blogs: [
            {
              title: 'Reading a sensor on a small battery',
              source: 'Lab notebook',
              description: 'How sampling affects power consumption.',
              publishedAt: '2026-07-18',
              url: 'https://example.org/notes/power',
            },
          ],
        });
      case 'achievements?limit=50':
        return ok({ achievements: [] });
      case 'bookings/available?days=21':
        return ok({ [time.date]: [counters['POST bookings'] ? replacement : time] });
      case 'guestbook':
        if (n === 1) return failure(503);
        if (n === 3) return ok({ entries: [] });
        return ok({ entries });
      case 'links':
        if (n === 1) return failure(503);
        return ok([
          {
            label: 'Code profile',
            url: 'https://github.com/fixture-user?session=' + serverPrivate,
            order: 1,
          },
          { label: 'Leave a note', url: 'https://ngl.naufalrf.net/', order: 2 },
          { label: serverPrivate, url: 'https://hidden.example.invalid', visible: false },
        ]);
    }
  }
  assert.equal(req.method, 'POST');
  const body = await req.json();
  if (path.startsWith('auth/')) {
    assert.equal(req.headers.get('x-portfolio-source-path'), '/guestbook');
    assert(!req.headers.has('origin') && !req.headers.has('x-portfolio-timezone'));
    if (path === 'auth/3d') return ok(auth.exchange(body));
    assert.equal(path, 'auth/sync');
    assert.deepEqual(Object.keys(body), ['guestbookToken']);
    auth.verifyTicket(body);
    return ok({ id: auth.id, email: privateUser, name: author, image: authorPhoto });
  }
  assert.equal(req.headers.get('x-portfolio-timezone'), zone);
  if (path === 'analytics') {
    clean(JSON.stringify([body, [...req.headers]]), 'analytics', sensitive);
    assert.deepEqual(Object.keys(body).sort(), ['entityType', 'eventType', 'page']);
    assert.equal(body.page, req.headers.get('x-portfolio-source-path'));
    assert(!/[?#@]/.test(body.page) && !body.page.startsWith('/auth/'));
    assert(['click', 'pageview'].includes(body.eventType));
    analytics.push(body);
    return ok({ success: true });
  }
  const action = {
    'games/start': 'arcade',
    guestbook: 'guestbook',
    bookings: 'booking',
    contact: 'contact',
    messages: 'ngl-message',
  }[path];
  if (action) {
    assert.equal(
      proofs.get(body.turnstileToken),
      action,
      'Missing, reused or wrong-action challenge proof'
    );
    proofs.delete(body.turnstileToken);
  }
  switch (path) {
    case 'games/start':
      assert.equal(req.headers.get('x-portfolio-source-path'), '/playground');
      assert.deepEqual(Object.keys(body).sort(), ['alias', 'game', 'turnstileToken']);
      assert.equal(body.alias, 'Test Pilot');
      assert.equal(body.game, n === 1 ? 'circuit' : 'sprint');
      arcade = {
        id: crypto.randomUUID(),
        game: body.game,
        round: 0,
        lives: 3,
        score: 0,
        streak: 0,
        board: boardFor(body.game, 0, () => 0),
        done: false,
      };
      return ok({ turn: arcade, token: arcadeToken });
    case 'games/turn': {
      assert.deepEqual(Object.keys(body).sort(), ['id', 'moves', 'round', 'token']);
      assert.equal(body.id, arcade.id);
      assert.equal(body.token, arcadeToken);
      if (n === 2) {
        // Simulate a committed turn whose first response was lost.
        assert.equal(body.moves, previousMoves);
        assert.equal(body.round, '0');
        return ok({ turn: arcade });
      }
      assert.equal(Number(body.round), arcade.round);
      const result = evaluateTurn(arcade, body.moves);
      assert(result);
      previousMoves = body.moves;
      arcade = {
        ...arcade,
        ...result,
        board: result.done ? '' : boardFor(arcade.game, result.round, () => 0),
      };
      if (n === 1) return failure(503);
      return ok({ turn: arcade });
    }
    case 'guestbook':
      assert.equal(req.headers.get('x-portfolio-source-path'), '/guestbook');
      assert.deepEqual(Object.keys(body).sort(), ['guestbookToken', 'message', 'turnstileToken']);
      auth.verifyTicket(body);
      assert(body.message === submittedNote, 'Unexpected public note');
      if (n === 1) return failure(403);
      if (n === 2) return failure(429);
      assert.equal(n, 3, 'Duplicate guestbook submission');
      entries.unshift({
        id: 'entry-b',
        message: body.message,
        createdAt: '2026-12-28T03:00:00Z',
        user: { name: author, image: authorPhoto, email: privateUser },
      });
      return ok({ id: 'entry-b', private: serverPrivate });
    case 'contact':
      assert.equal(body.email, visitor);
      assert.equal(body.message, contact);
      return ok({ success: true });
    case 'messages':
      assert.deepEqual(Object.keys(body).sort(), ['content', 'turnstileToken']);
      assert.equal(body.content, anonymous);
      return ok({ success: true, metadata: serverPrivate, content: anonymous });
    case 'bookings':
      assert.equal(body.email, visitor);
      assert.equal(body.notes, notes);
      assert.equal(body.phone, phone);
      if (n === 1) {
        assert.equal(body.slotId, time.id);
        return failure(409);
      }
      assert.equal(body.slotId, replacement.id);
      return ok({
        id: 'booking-fixture',
        status: 'PENDING',
        date: replacement.date,
        time: replacement.startTime,
        duration: 30,
      });
    case 'rag/chat':
      if (n === 1) {
        assert.deepEqual(body, { message: 'Show a meeting' });
        return Response.json({
          sessionId,
          message: '**Your options** · <em>literal</em> [Work](https://naufalrf.net/projects)',
          pendingAction: {
            tool: 'create_booking',
            actionId,
            description: 'Pick a slot',
            missingFields: ['slotId'],
            slotOptions: [
              {
                slotId: replacement.id,
                label: '14:00 WIB',
                dateTimeIso: time.date + 'T14:00:00+07:00',
              },
            ],
          },
        });
      }
      assert.equal(body.sessionId, sessionId);
      if (n === 3) {
        assert.equal(body.message, 'Sign the guestbook');
        return Response.json({
          sessionId,
          message: 'Publish your note?',
          pendingAction: {
            tool: 'submit_guestbook',
            description: 'Post the note',
            actionId,
            missingFields: [],
          },
        });
      }
      assert.equal(body.message, replacement.id);
      return Response.json({
        sessionId,
        message: 'Review your request.',
        pendingAction: {
          tool: 'create_booking',
          actionId,
          description: 'Create a meeting at ' + replacement.id,
          missingFields: [],
        },
      });
    case 'rag/chat/confirm':
      assert.deepEqual(body, { sessionId, actionId, confirm: true });
      return Response.json({ success: true, message: 'Meeting request received.' });
    default:
      assert.fail('Unexpected Admin operation');
  }
}

const widgetScript = `
  window.turnstile={
    render(element,options) {
      const id=crypto.randomUUID();
      element.dataset.widget=id;
      window.issueSyntheticProof(options.sitekey,options.action).then(token=>{
        if(token)options.callback(token);
        else options['error-callback']();
      });
      return id;
    },
    remove(id){
      const widget=document.querySelector('[data-widget="'+id+'"]');
      if(widget)delete widget.dataset.widget;
    }
  };`;

async function intercept(context, page, worker, env, fail) {
  await context.exposeBinding('issueSyntheticProof', ({ frame }, key, action) => {
    try {
      assert.equal(new URL(frame.url()).origin, site);
      assert.equal(key, siteKey);
      assert(['booking', 'ngl-message', 'contact', 'guestbook', 'arcade'].includes(action));
      if (count('challenge ' + action) === 1) {
        if (action === 'arcade') return firstArcadeProof.promise;
        if (['contact', 'guestbook'].includes(action)) return null;
      }
      const token = 'proof-' + crypto.randomUUID();
      proofs.set(token, action);
      return token;
    } catch (error) {
      fail(error);
    }
  });
  const execution = {
    waitUntil(task) {
      Promise.resolve(task).catch(fail);
    },
  };
  async function respond(request) {
    const url = new URL(request.url);
    clean(request.headers.get('referer') || '', 'HTTP referrer', sensitive);
    if (url.origin === admin) return auth.adminPage(request);
    if (url.href === turnstile)
      return new Response(widgetScript, { headers: { 'content-type': 'text/javascript' } });
    if (url.href === avatar || url.href === authorPhoto) {
      count('avatar');
      assert(!request.headers.has('referer') && !request.headers.has('cookie'));
      return new Response(
        '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><path fill="cyan" d="M0 0h48v48H0z"/></svg>',
        { headers: { 'content-type': 'image/svg+xml' } }
      );
    }
    assert.equal(url.origin, site, 'Unexpected browser origin');
    if (sessionOutage && url.pathname === '/api/session') {
      count('unavailable session');
      return failure(503);
    }
    if (url.pathname !== '/api/auth/callback') clean(url.href, 'unexpected URL', [sessionId]);
    if (request.method === 'POST') {
      assert.equal(request.headers.get('origin'), site, 'Native browser origin');
      const data = await request.clone().text();
      auth.assertPrivate(data);
      assert(
        !data.includes(bearer) && !data.includes('guestbookToken'),
        'Browser received a guestbook bearer'
      );
      if (url.pathname === '/api/guestbook') {
        assert.deepEqual(Object.keys(JSON.parse(data)).sort(), [
          'message',
          'timezone',
          'turnstileToken',
        ]);
      }
      if (url.pathname === '/api/analytics') clean(data, 'browser analytics payload', sensitive);
    }
    const response = await worker.fetch(request, env, execution);
    if (url.pathname === '/api/games/start' && response.ok) {
      assert.deepEqual(response.headers.getSetCookie(), [
        '__Host-nau-arcade=' +
          arcadeToken +
          '; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax',
      ]);
    } else auth.checkResponse(url.pathname, response);
    if (response.status >= 400) {
      const expected =
        (url.pathname === '/api/games/turn' && response.status === 503) ||
        (url.pathname === '/api/bookings' && response.status === 409) ||
        (url.pathname === '/api/guestbook' &&
          request.method === 'POST' &&
          [400, 429].includes(response.status)) ||
        (['/api/links', '/api/guestbook'].includes(url.pathname) && response.status === 503);
      assert(expected, 'Unexpected ' + response.status + ' at ' + url.pathname);
      count('handled failures');
    }
    if (url.pathname.startsWith('/api/')) {
      assert.match(response.headers.get('cache-control'), /no-store/);
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
      const payload = await response.clone().text();
      auth.assertPrivate(payload);
      assert(!payload.includes(arcadeToken), 'Browser must not receive a run credential');
      if (
        [
          '/api/session',
          '/api/guestbook',
          '/api/guestbook/session',
          '/api/auth/guestbook-start',
          '/api/auth/guestbook-logout',
          '/api/messages',
          '/api/links',
          '/api/auth/callback',
        ].includes(url.pathname)
      )
        clean(payload, url.pathname + ' response');
      if (url.pathname === '/api/guestbook/session') {
        const identity = JSON.parse(payload);
        if (identity.signed)
          assert.deepEqual(identity, { signed: true, name: author, image: authorPhoto });
        else assert.deepEqual(identity, { signed: false });
      }
      if (url.pathname === '/api/auth/callback')
        assert(!response.headers.get('location')?.includes('?'));
    }
    return response;
  }

  // Playwright's routing callback receives only the first hop in a redirect
  // chain. Intercept documents in Chromium Fetch instead so every actual 302
  // redirection reaches the browser without contacting any real service.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Fetch.enable', {
    patterns: [{ resourceType: 'Document', requestStage: 'Request' }],
  });
  cdp.on('Fetch.requestPaused', async ({ requestId, request }) => {
    try {
      assert.equal(request.method, 'GET');
      // Fetch pauses navigation before Chromium attaches fetch metadata or
      // cookies. Derive the origin from the initiating page and read only
      // cookies Chromium accepted for this exact URL, including redirect hops.
      const outgoing = new Headers(request.headers);
      if (request.url === site + '/api/auth/guestbook-start' && !outgoing.has('sec-fetch-site')) {
        const from = new URL(page.url());
        assert(from.pathname === '/guestbook', 'Login must start from the wall');
        outgoing.set(
          'sec-fetch-site',
          from.origin === new URL(request.url).origin ? 'same-origin' : 'cross-site'
        );
      }
      if (!outgoing.has('cookie')) {
        const jar = await context.cookies(request.url);
        if (jar.length)
          outgoing.set('cookie', jar.map(({ name, value }) => name + '=' + value).join('; '));
      }
      const reply = await respond(new Request(request.url, { headers: outgoing }));
      const headers = [...reply.headers]
        .filter(([name]) => name !== 'set-cookie')
        .map(([name, value]) => ({ name, value }));
      for (const value of reply.headers.getSetCookie()) headers.push({ name: 'set-cookie', value });
      await cdp.send('Fetch.fulfillRequest', {
        requestId,
        responseCode: reply.status,
        responseHeaders: headers,
        body: Buffer.from(await reply.arrayBuffer()).toString('base64'),
      });
    } catch (error) {
      fail(error);
      await cdp
        .send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })
        .catch(() => {});
    }
  });
  await context.routeWebSocket('**/*', (socket) => {
    fail(new Error('Unexpected WebSocket connection'));
    socket.close();
  });
  await context.route('**/*', async (route) => {
    const req = route.request();
    try {
      const request = new Request(req.url(), {
        method: req.method(),
        headers: await req.allHeaders(),
        body: req.postDataBuffer() || undefined,
      });
      const reply = await respond(request);
      const headers = Object.fromEntries(reply.headers);
      if (reply.headers.has('set-cookie'))
        headers['set-cookie'] = reply.headers.getSetCookie().join('\n');
      await route.fulfill({
        status: reply.status,
        headers,
        body: Buffer.from(await reply.arrayBuffer()),
      });
    } catch (error) {
      fail(error);
      await route.abort('blockedbyclient').catch(() => {});
    }
  });
}

async function audit(page, checkChat = false) {
  const state = await page.evaluate(() => ({
    url: location.href,
    referrer: document.referrer,
    history: history.state,
    cookies: document.cookie,
    local: { ...localStorage },
    tab: { ...sessionStorage },
    navigation: performance.getEntriesByType('navigation').map((entry) => entry.name),
    resources: performance.getEntriesByType('resource').map((entry) => entry.name),
  }));
  clean(
    JSON.stringify(state),
    'browser state',
    checkChat ? sensitive : [wallText, author, submittedNote]
  );
  assert(!JSON.stringify(state.local).includes(sessionId), 'Chat session escaped tab storage');
  assert(!state.cookies.includes('__Host-nau-'), 'Browser JS can read a sign-in cookie');
  assert(!state.url.includes('?'), 'Reader retained a query');
  count('privacy checkpoints');
}

async function run(context, page) {
  const at = (selector) => page.locator(selector);
  const click = (selector) => (mobile ? at(selector).tap() : at(selector).click());
  const contains = async (selector, text) =>
    at(selector).filter({ hasText: text }).first().waitFor();
  async function reader(path) {
    await page.waitForURL(site + path);
    await at('#panel[data-route="' + path + '"] .reader').waitFor();
    assert(
      await at('.reader').evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
      'Reader overflow at ' + path
    );
  }
  async function visit(path) {
    await click('#directory');
    await click('#guide-links a[data-path="' + path + '"]');
    await reader(path);
  }
  async function fill(form, values) {
    for (const [name, value] of Object.entries(values))
      await at(form + ' [name="' + name + '"]').fill(value);
  }
  await page.goto(site + '/', { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  await at('#world.live canvas[data-frames]').waitFor({ timeout: 45000 });
  assert(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some(
        (face) => face.family === 'Cover' && face.status === 'loaded'
      );
    }),
    'The local display font did not decode'
  );
  await at('#tour[open]').waitFor();
  const music = '#tour [data-tour-music]';
  if ((await at(music).getAttribute('aria-pressed')) === 'true') await click(music);
  await click('#tour [data-tour-skip]');
  assert(
    await at('audio')
      .first()
      .evaluate((audio) => audio.paused)
  );
  await visit('/contact');
  await fill('#contact', { name: 'Test Visitor', email: visitor, message: contact });
  await click('#contact .btn');
  await contains('#contact output', /unavailable|verification failed/i);
  assert(!counters['POST contact']);
  assert.equal(await at('#contact textarea').inputValue(), contact);
  await click('#contact .btn');
  await contains('#contact output', /message was sent/i);
  assert.equal(await at('#contact textarea').inputValue(), '');
  await audit(page);

  await click('#content a[data-path="/contact/meeting"]');
  await reader('/contact/meeting');
  async function select(slot) {
    await click('#call-picker [data-day="' + slot.date + '"]:enabled');
    await click('#call-picker [data-slot="' + slot.id + '"]');
    await contains('.call-status', slot.startTime);
  }
  await select(time);
  await fill('#book', { name: 'Test Visitor', email: visitor, phone, notes });
  await click('#book .btn');
  await contains('.call-status', /taken/i);
  await select(replacement);
  assert.equal(await at('#book [name=notes]').inputValue(), notes);
  await click('#book .btn');
  await contains('.call-status', /Pending approval/);
  assert.equal(counters['POST bookings'], 2);
  await audit(page);

  await visit('/chat');
  await at('#ask input').fill('Show a meeting');
  await at('#ask input').press('Enter');
  await contains('#thread .answer strong', 'Your options');
  assert.equal(await at('#thread em').count(), 0);
  assert.equal(await at('#thread [data-decision=yes]').count(), 0);
  await click('#thread [data-assistant-slot]');
  await contains('#thread .pending-action strong', '14:00 WIB');
  await click('#thread [data-decision=yes]');
  await contains('#thread .answer', 'Meeting request received.');
  assert.equal(await at('#thread [data-decision]').count(), 0);
  await audit(page);
  await visit('/links');
  await contains('.social-state', /saved links/i);
  await click('.social-state button');
  const profileLink = at('.social-profiles').getByRole('link', { name: /Code profile · GitHub/i });
  await profileLink.waitFor();
  assert.equal(await profileLink.innerText(), 'GitHub');
  assert.equal(await profileLink.getAttribute('href'), 'https://github.com/fixture-user');
  assert.equal(await at('.social-lists a').count(), 2);
  await click('.social-lists [data-path="/ngl"]');
  await reader('/ngl');
  await at('#ngl-text').fill(anonymous);
  await click('#ngl-form .btn');
  await contains('.ngl-result h2', 'Message sent.');
  assert.equal(await at('#ngl-text').inputValue(), '');
  await audit(page);
  await visit('/chat');
  await contains('#thread .answer', 'Meeting request received.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await reader('/chat');
  await contains('#thread .answer', 'Meeting request received.');
  assert.equal(await at('#thread [data-decision]').count(), 0);
  await at('#ask input').fill('Sign the guestbook');
  await at('#ask input').press('Enter');
  await contains('#thread .answer', /sign in and post a public note/i);
  assert.equal(await at('#thread [data-decision]').count(), 0);
  await at('#thread a[href="/guestbook"]').waitFor();
  await click('.ai-flow [data-clear]');
  await audit(page, true);

  // A stale callback goes straight to a clean, public reader without OAuth.
  await page.goto(
    site +
      '/api/auth/callback?state=' +
      crypto.randomUUID() +
      '&guestbook_sync=1&guestbook_token=' +
      bearer +
      '&guestbook_email=' +
      privateUser,
    { waitUntil: 'domcontentloaded' }
  );
  await reader('/guestbook');
  await contains('#notes', 'Couldn’t load the guestbook');
  assert.equal(await at('#notes .wall-entry').count(), 0);
  await click('#notes button');
  await contains('#notes .wall-entry p', wallText);
  assert.equal(await at('#notes em').count(), 0);
  await at('#login[href="/api/auth/guestbook-start"]').waitFor();
  assert.equal((await at('#login').innerText()).trim(), 'Sign in with Google');
  assert.equal(await at('#login svg[aria-hidden="true"] path[fill]').count(), 4);
  if (mobile) {
    const original = page.viewportSize();
    for (const [width, height] of [
      [568, 320],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      const visible = await at('.reader').evaluate((reader) => {
        reader.scrollTop = 0;
        return (
          reader.scrollWidth <= reader.clientWidth + 1 &&
          reader.querySelector('#login').getBoundingClientRect().height >= 44 &&
          reader.querySelector('#notes .wall-entry p').getBoundingClientRect().top <
            reader.getBoundingClientRect().bottom
        );
      });
      assert.ok(visible, 'Guestbook sign-in and first entry fit ' + width + ' x ' + height);
    }
    await page.setViewportSize(original);
  }
  assert.equal(await at('#content form, #logout, #content a[href^="/auth/"]').count(), 0);
  assert(!(await context.cookies(site)).some((item) => item.name.startsWith('__Host-nau-')));
  await audit(page, true);
  const photo = at('#notes .wall-portrait img').first();
  await photo.scrollIntoViewIfNeeded();
  await photo.evaluate((img) => img.decode());
  assert.equal(await photo.getAttribute('src'), avatar);
  assert.equal(await photo.getAttribute('referrerpolicy'), 'no-referrer');
  assert.equal(
    await photo.getAttribute('crossorigin'),
    null,
    'Display-only portraits do not require CORS'
  );
  await contains('#notes time', '25 Dec 2026');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await reader('/guestbook');
  await contains('#notes', 'No public notes yet.');
  assert.equal(await at('#notes button, #content form').count(), 0);
  for (const path of ['/auth/sign-in', '/auth/error']) {
    await page.goto(site + path, { waitUntil: 'domcontentloaded' });
    await reader(path);
    assert.equal(await at('#login, #content form, #content a[href^="/api/auth/"]').count(), 0);
    await click('#content a[data-path="/guestbook"]');
    await reader('/guestbook');
    await contains('#notes .wall-entry p', wallText);
    await audit(page, true);
  }
  for (const key of ['POST auth/sync', 'POST guestbook', 'challenge guestbook'])
    assert.equal(counters[key] ?? 0, 0, key);
  await click('#login');
  await reader('/guestbook');
  await contains('#note .note-author strong', author);
  await auth.checkSession(context, true);
  await audit(page, true);
  const portrait = at('#note .wall-portrait img');
  await portrait.evaluate((image) => image.decode());
  assert(
    await at('#note').evaluate((form) => form.scrollWidth <= form.clientWidth + 1),
    'Guestbook composer overflow'
  );
  clean(await at('#write-note').innerHTML(), 'guestbook composer');
  assert.equal(await portrait.getAttribute('src'), authorPhoto);
  assert.equal(await portrait.getAttribute('referrerpolicy'), 'no-referrer');
  const field = at('#public-message');
  const post = '#note [type=submit]';
  assert.equal(await field.getAttribute('maxlength'), '500');
  await field.fill('   ');
  await click(post);
  await contains('#note output', /up to 500/);
  assert(!counters['challenge guestbook']);
  await field.fill(submittedNote);
  await contains('#note-count', submittedNote.length + ' / 500');
  for (const [attempt, error] of [
    /unavailable/i,
    /verification failed/i,
    /too many requests/i,
  ].entries()) {
    await click(post);
    await contains('#note output', error);
    assert.equal(counters['POST guestbook'] ?? 0, attempt);
    assert((await field.inputValue()) === submittedNote, 'Draft lost on rejected submission');
    assert(await at(post).isEnabled());
    assert.equal(await at('#notes .wall-entry').count(), 1);
    await audit(page, true);
  }
  const reads = counters['GET guestbook'];
  await click(post);
  await contains('#note output', /note was submitted/i);
  await contains('#notes .wall-entry p', submittedNote);
  assert.equal(counters['GET guestbook'], reads + 1);
  assert.equal(await at('#notes .wall-entry').count(), 2);
  assert.equal(await at('#notes .wall-entry p b').count(), 0);
  assert.equal(await field.inputValue(), '');
  await contains('#note-count', '0 / 500');
  await audit(page, true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await reader('/guestbook');
  await contains('#note .note-author strong', author);
  await contains('#notes .wall-entry p', submittedNote);
  await auth.checkSession(context, true);
  await audit(page, true);
  await click('#logout');
  await at('#login').waitFor();
  assert.equal(await at('#note,#logout').count(), 0);
  await auth.checkSession(context, false);
  await audit(page, true);
  await page
    .goto(auth.callback(), { waitUntil: 'domcontentloaded' })
    .catch(() => assert.fail('Code replay did not redirect safely'));
  await reader('/auth/error');
  await auth.checkSession(context, false);
  await audit(page, true);
  await click('#content a[data-path="/guestbook"]');
  await reader('/guestbook');
  await at('#login').waitFor();
  await contains('#notes .wall-entry p', submittedNote);
  for (const key of [
    'guestbook login started',
    'Admin sign-in',
    'Admin code issued',
    'POST auth/3d',
    'guestbook session issued',
    'guestbook logout',
  ])
    assert.equal(counters[key], 1, key);
  assert.equal(counters['POST auth/sync'], 2, 'Worker must recheck the session after a reload');
  assert.equal(counters['challenge guestbook'], 4);
  assert.equal(counters['POST guestbook'], 3);
  for (const route of ['contact', 'messages', 'rag/chat/confirm'])
    assert.equal(counters['POST ' + route], 1, 'Unexpected count for ' + route);
  assert.equal(
    counters['POST rag/chat'],
    3,
    'Replaying the transcript must not resubmit a message'
  );
  assert.equal(counters['GET links'], 2, 'Retry should request the links exactly once');
  assert(counters.avatar >= 1);
  assert.equal(counters['challenge contact'], 2);
  assert.equal(counters['challenge booking'], 2);
  assert.equal(counters['challenge ngl-message'], 1);
  await visit('/playground');
  await click('[data-pick=circuit]');
  await at('#arc-name').fill('Test Pilot');
  await contains('[data-leaders]', 'Checking scores');
  await click('.arc-buttons [value=ranked]');
  await at('.challenge[data-widget]').waitFor({ state: 'attached' });
  firstScores.resolve();
  await contains('[data-leaders]', 'No scores');
  firstArcadeProof.resolve(null);
  await contains('#arc-status', 'Verification failed');
  assert.equal(counters['GET games/circuit'], 1);
  assert(!arcade);
  await click('.arc-buttons [value=ranked]');
  await at('.arc-pads').waitFor();
  const cookie = (await context.cookies(site)).find((c) => c.name === '__Host-nau-arcade');
  assert(cookie?.httpOnly && cookie.secure && cookie.value === arcadeToken);
  assert(!(await page.evaluate(() => document.cookie.includes('nau-arcade'))));
  for (let round = 0; round < rounds; round++) {
    await at('.arc-stage[data-state=playing] .arc-pads').waitFor();
    for (let pad = 1; pad <= circuitDepth(round); pad++)
      await click('.arc-pads button:nth-child(' + pad + ')');
    if (round === 0) {
      await contains('.arc-result button', 'Retry');
      await click('.arc-result button');
    }
    await contains('.arc-result button', round === rounds - 1 ? 'Back to arcade' : 'Next round');
    await click('.arc-result button');
  }
  await contains('[data-leaders] li', 'Test Pilot');
  assert.equal(await at('[data-leaders] b').innerText(), '6,600');
  assert.equal(counters['challenge arcade'], 2);
  assert.equal(counters['POST games/start'], 1);
  assert.equal(counters['POST games/turn'], rounds + 1);
  const sprint = await checkSprint(page, false, 'ranked');
  assert.equal(sprint.score, 1400);
  assert.equal(sprint.gates, 5);
  assert.equal(arcade.game, 'sprint');
  assert.equal(arcade.round, 1);
  assert.equal(arcade.score, sprint.score);
  assert.equal(counters['challenge arcade'], 3);
  assert.equal(counters['POST games/start'], 2);
  assert.equal(counters['POST games/turn'], rounds + 2);
  assert(!(await page.evaluate(() => document.cookie.includes('nau-arcade'))));
  assert.equal(counters['handled failures'], 6);
  assert.equal(proofs.size, 0, 'Unconsumed Turnstile proof');
  await click('.reader-toolbar a[data-path="/publications"]');
  await reader('/publications');
  const article = at('#article-list .article-record');
  await contains('#article-list summary', 'Reading a sensor');
  for (const open of [true, false]) {
    assert.equal(await article.evaluate((el) => el.open), open);
    assert(
      await article.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      'The article disclosure must fit its column'
    );
    if (open) await click('#article-list summary');
  }
  for (const path of [
    '/contact',
    '/contact/meeting',
    '/chat',
    '/links',
    '/ngl',
    '/playground',
    '/guestbook',
    '/publications',
  ])
    assert(
      analytics.some((e) => e.page === path && e.eventType === 'pageview'),
      'Missing pageview for ' + path
    );

  // Simulate a failed edge response on a fresh page. Visitors must never
  // send personal information into an unlabeled local preview.
  sessionOutage = true;
  for (const path of [
    '/contact',
    '/auth/sign-in',
    '/guestbook',
    '/chat',
    '/ngl',
    '/contact/meeting',
  ]) {
    await page.goto(site + path, { waitUntil: 'domcontentloaded' });
    await reader(path);
    if (path === '/guestbook') {
      await contains('#notes', 'Couldn’t load the guestbook');
      assert.equal(await at('#notes .wall-entry').count(), 0);
    } else if (path === '/auth/sign-in') {
      await contains('#content', 'Sign in from the wall');
    } else await contains('#content', 'Reload this page to reconnect');
    assert.equal(
      await at('#content form, #login, #call-picker, .ai-flow, .demo-label').count(),
      0,
      path
    );
    await audit(page, true);
  }
  assert.equal(counters['unavailable session'], 6);
}

// Snapshot once so parallel builds cannot change the browser graph mid-flow.
const root = await mkdtemp(join(tmpdir(), 'nau-journey-'));
const originalFetch = globalThis.fetch;
let browser;
try {
  const build = process.env.JOURNEY_DIST
    ? resolve(process.env.JOURNEY_DIST)
    : new URL('../../dist/', import.meta.url);
  await cp(build, root, { recursive: true });
  const fatal = Promise.withResolvers();
  const fail = (error) => fatal.reject(error);
  globalThis.fetch = async (...args) => {
    try {
      return await fakeAdmin(...args);
    } catch (error) {
      fail(error);
      throw error;
    }
  };
  const workerPath = join(root, '_worker.js');
  const entry = (await stat(workerPath)).isDirectory() ? join(workerPath, 'index.js') : workerPath;
  const worker = (await import(pathToFileURL(entry))).default;
  assert.equal(typeof worker?.fetch, 'function', 'Expected an advanced-mode Pages Worker');
  const env = {
    PUBLIC_SITE_URL: site,
    ADMIN_API_URL: admin,
    ENABLE_WRITES: 'true',
    PUBLIC_TURNSTILE_SITE_KEY: siteKey,
    ASSETS: await localAssets(root),
  };
  const generated = await checkPages(root, worker, env);
  for (const headers of [{}, { 'sec-fetch-site': 'cross-site' }]) {
    const denied = await worker.fetch(
      new Request(site + '/api/auth/guestbook-start', { headers }),
      env
    );
    assert.equal(denied.status, 403);
    assert(!denied.headers.has('set-cookie') && !denied.headers.has('location'));
  }
  browser = await launch();
  const context = await browser.newContext({
    ...profile(...(mobile ? [390, 844] : [1280, 800])),
    offline: true,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', fail);
  page.on('console', (message) => {
    try {
      clean(message.text(), 'console', sensitive);
      if (message.type() === 'error')
        assert(
          /Failed to load resource: the server responded with a status of (400|409|429|503)/i.test(
            message.text()
          ),
          'Unexpected Chromium console error: ' + message.text().slice(0, 175)
        );
    } catch (error) {
      fail(error);
    }
  });
  await intercept(context, page, worker, env, fail);
  await Promise.race([run(context, page), fatal.promise]);
  console.log(
    JSON.stringify({
      browser: browser.version(),
      viewport: page.viewportSize(),
      offline: true,
      ok: true,
      generated,
      visits: analytics.length,
      counters,
    })
  );
} catch (error) {
  clean(error?.stack ?? error, 'test failure diagnostic', sensitive);
  throw error;
} finally {
  await browser?.close();
  globalThis.fetch = originalFetch;
  await rm(root, { recursive: true, force: true });
}
