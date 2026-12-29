// No deployment, external site, credentials or installed browser are needed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const live = 'https://3d.naufalrf.net';
const active = {
  guestbookReady: true,
  live: true,
  reads: true,
  siteKey: 'test-key',
  socket: '',
};
const offline = {
  guestbookReady: false,
  live: false,
  reads: false,
  siteKey: '',
  socket: '',
};
const denied = (status) => (error) =>
  error.status === status && !error.message.includes('sentinel');
const aborted = (error) => error.name === 'AbortError';
const ok = (data) => Response.json({ success: true, data });
let sequence = 0;
function client(name, run) {
  test(name, async () => {
    const names = [
      'fetch',
      'location',
      'document',
      'turnstile',
      'getComputedStyle',
      'innerWidth',
      'innerHeight',
    ];
    const saved = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
    const mock = { calls: [], session: active, reply: () => ok({}) };
    try {
      globalThis.location = new URL(live);
      globalThis.fetch = async (path, init) => {
        mock.calls.push({ path, ...init });
        return path === '/api/session' ? Response.json(mock.session) : mock.reply();
      };
      // Bun collapses query suffixes on file: URLs. A relative specifier gives
      // each independent browser fixture its own memoized session.
      const api = await import('../../src/services/api.js?case=' + sequence++);
      await run(api, mock);
    } finally {
      names.forEach((key, i) =>
        saved[i] ? Object.defineProperty(globalThis, key, saved[i]) : delete globalThis[key]
      );
    }
  });
}
client(
  'an unsupported protocol stays offline and never loads a verification script',
  async (api, mock) => {
    globalThis.location = new URL('about:blank');
    assert.deepEqual(await api.session(), offline);
    await assert.rejects(api.read('/about'), denied(503));
    await assert.rejects(api.send('/contact', {}), denied(403));
    await assert.rejects(api.challenge({}, 'booking'), denied(503));
    assert.equal(mock.calls.length, 0);
  }
);
client(
  'session is memoized and preview cannot promote itself to live writes',
  async (api, mock) => {
    globalThis.location = new URL('http://127.0.0.1:3007');
    const [first, second] = await Promise.all([api.session(), api.session()]);
    assert.equal(first, second);
    assert.deepEqual(first, { ...offline, reads: true, siteKey: active.siteKey });
    await assert.rejects(api.send('/contact', {}), denied(403));
    await assert.rejects(api.challenge({}, 'contact'), denied(503));
    assert.equal(mock.calls.length, 1);
    mock.reply = () => ok({ projects: [{ slug: 'example' }] });
    assert.deepEqual(await api.read('/projects'), { projects: [{ slug: 'example' }] });
  }
);
client('a failed production session discovery cannot silently enter demo mode', async (api) => {
  let requests = 0;
  globalThis.fetch = async (path) => {
    assert.equal(path, '/api/session');
    requests++;
    return new Response('unavailable', { status: 503 });
  };
  assert.deepEqual(await api.session(), { ...offline, unavailable: true });
  await assert.rejects(api.send('/contact', {}), denied(403));
  await assert.rejects(api.read('/guestbook'), denied(503));
  await assert.rejects(api.challenge({}, 'contact'), denied(503));
  assert.equal(requests, 1);
});
client(
  'a missing Admin binding on the production domain never selects demo notes',
  async (api, mock) => {
    mock.session = offline;
    assert.deepEqual(await api.session(), { ...offline, unavailable: true });
  }
);

client(
  'the readiness gate is required even when the old session says signed in',
  async (api, mock) => {
    mock.session = { ...active, signed: true, guestbookReady: false };
    assert.deepEqual(await api.session(), { ...active, guestbookReady: false });
    await assert.rejects(api.send('/guestbook', { message: 'test' }), denied(403));
    await assert.rejects(api.challenge({}, 'guestbook'), denied(503));
    assert.equal(mock.calls.length, 1);
  }
);
client(
  'unsupported destinations, nested paths and query injection never trigger a request',
  async (api, mock) => {
    for (const path of [
      '//invalid.test',
      'https://invalid.test',
      '/api/projects',
      '/projects/a/b',
      '/projects/%2f',
      '/projects?limit=1',
      '/bookings/available?days=21&extra=1',
      '/auth/sync',
    ]) {
      await assert.rejects(api.read(path), denied(404));
      await assert.rejects(api.send(path, {}), denied(404));
    }
    await assert.rejects(api.challenge({}, 'bookings'), denied(400));
    assert.equal(mock.calls.length, 0);
  }
);
client(
  'reads unwrap the public envelope, writes add the visitor zone and chat keeps its raw action response',
  async (api, mock) => {
    mock.reply = () => ok({ sample: true });
    for (const path of [
      '/about',
      '/projects',
      '/projects/ink-board',
      '/guestbook',
      '/blogs',
      '/achievements',
      '/bookings/available?days=21',
      '/links',
    ]) {
      assert.deepEqual(await api.read(path), { sample: true });
      assert.equal(mock.calls.at(-1).path, '/api' + path);
    }
    const result = { sessionId: 'abc', message: 'Test', suggestedActions: [] };
    mock.reply = () => Response.json(result);
    assert.deepEqual(await api.send('/rag/chat', { message: 'Hello' }), result);
    mock.reply = () => Response.json({ success: false, message: 'Cancelled' });
    assert.deepEqual(
      await api.send('/rag/chat/confirm', { sessionId: 'abc', actionId: 'slot', confirm: false }),
      { success: false, message: 'Cancelled' }
    );
    const sent = mock.calls.at(-1);
    assert.equal(sent.method, 'POST');
    assert.equal(sent.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(sent.body), {
      sessionId: 'abc',
      actionId: 'slot',
      confirm: false,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    for (const call of mock.calls) {
      assert.equal(call.mode, 'same-origin');
      assert.equal(call.credentials, 'same-origin');
      assert.equal(call.referrerPolicy, 'no-referrer');
      assert.equal(call.redirect, 'error');
      assert.equal(call.cache, 'no-store');
    }
    await assert.rejects(api.send('/auth/logout', {}), denied(404));
  }
);
client('private reply text and transport errors stay out of visible errors', async (api, mock) => {
  mock.reply = () =>
    Response.json(
      { success: false, error: { message: 'sentinel', code: 'RATE_LIMITED' } },
      { status: 429 }
    );
  await assert.rejects(
    api.send('/rag/chat', { message: 'hello' }),
    (e) => denied(429)(e) && e.code === 'RATE_LIMITED'
  );
  mock.reply = () => new Response('<html>sentinel</html>');
  await assert.rejects(api.read('/projects'), denied(502));
  mock.reply = () => {
    throw Object.assign(new Error('sentinel'), { status: 451 });
  };
  await assert.rejects(api.read('/projects'), denied(0));
  mock.reply = () => Response.json({ error: { message: 'sentinel' } }, { status: 401 });
  await assert.rejects(api.send('/contact', { message: 'hello' }), denied(401));
});
client(
  'one aborted reader leaves shared session discovery intact and cancels only its own fetch',
  async (api, mock) => {
    const controller = new AbortController();
    let release;
    globalThis.fetch = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    const blocked = api.read('/projects', controller.signal);
    controller.abort();
    await assert.rejects(blocked, aborted);
    release(Response.json(active));
    assert.deepEqual(await api.session(), active);
    const reader = new AbortController();
    globalThis.fetch = async (path, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        reader.abort();
      });
    await assert.rejects(api.read('/about', reader.signal), aborted);
    await assert.rejects(api.send('/contact', {}, reader.signal), aborted);
    assert.equal(mock.calls.length, 0);
  }
);
client(
  'Turnstile is explicitly loaded once and every solved, expired or cancelled widget is removed',
  async (api) => {
    const scripts = [],
      widgets = [],
      removed = [];
    globalThis.document = {
      createElement: () => ({}),
      head: {
        appendChild(script) {
          scripts.push(script);
          globalThis.turnstile = {
            render(element, options) {
              widgets.push(options);
              return widgets.length;
            },
            remove(id) {
              removed.push(id);
            },
          };
          script.onload();
        },
      },
    };
    const host = { parentElement: { clientWidth: 620 } };
    globalThis.getComputedStyle = () => ({ paddingLeft: '16px', paddingRight: '16px' });
    globalThis.innerWidth = 800;
    globalThis.innerHeight = 320;
    await api.session();
    assert.equal(scripts.length, 0);
    const wait = () => new Promise((resolve) => setTimeout(resolve, 0));
    const token = api.challenge(host, 'contact');
    await wait();
    assert.equal(
      scripts[0].src,
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    );
    assert.equal(widgets[0].sitekey, active.siteKey);
    assert.equal(widgets[0].action, 'contact');
    assert.equal(widgets[0].size, 'compact');
    assert.equal(widgets[0]['response-field'], false);
    await assert.rejects(api.challenge(host, 'contact'), (e) => e.code === 'VERIFICATION_PENDING');
    widgets[0].callback('verified');
    assert.equal(await token, 'verified');
    globalThis.innerHeight = 600;
    host.parentElement.clientWidth = 332;
    const expired = api.challenge(host, 'booking');
    await wait();
    assert.equal(widgets[1].size, 'flexible');
    widgets[1]['expired-callback']();
    await assert.rejects(expired, denied(503));
    const controller = new AbortController();
    host.parentElement.clientWidth = 302;
    const cancelled = api.challenge(host, 'ngl-message', controller.signal);
    await wait();
    assert.equal(widgets[2].size, 'compact');
    controller.abort();
    await assert.rejects(cancelled, aborted);
    widgets[2].callback('too late');
    assert.deepEqual(removed, [1, 2, 3]);
    assert.equal(scripts.length, 1);
  }
);
client('failed verification scripts are removed and a later submission can retry', async (api) => {
  let scripts = 0,
    removed = 0;
  globalThis.document = {
    createElement: () => ({
      remove() {
        removed++;
      },
    }),
    head: {
      appendChild(script) {
        scripts++;
        script.onerror();
      },
    },
  };
  await assert.rejects(api.challenge({}, 'contact'), denied(503));
  await assert.rejects(api.challenge({}, 'contact'), denied(503));
  assert.equal(scripts, 2);
  assert.equal(removed, 2);
});
