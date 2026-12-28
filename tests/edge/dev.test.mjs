import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dev } from 'astro';

test('Astro dev passes the original API query to the read-only Worker', async (t) => {
  process.env.ADMIN_API_URL = 'off';
  process.env.PUBLIC_CURSOR_WS_URL = 'off';
  const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.stop());
  const request = (route, method = 'GET') =>
    fetch('http://127.0.0.1:' + server.address.port + '/api/' + route, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
  const session = await request('session');
  assert.equal(session.status, 200);
  const settings = await session.json();
  assert.equal(settings.reads, false);
  assert.equal(settings.live, false);
  assert.equal((await request('session?extra=1')).status, 400);
  assert.equal((await request('bookings/available?days=7')).status, 400);
  assert.equal((await request('bookings/available?days=21')).status, 503);
  assert.equal((await request('contact', 'POST')).status, 403);
});
