import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';

const flow = '__Host-nau-gb-flow';
const session = '__Host-nau-gb-session';
const nonce = /^[a-zA-Z0-9_-]{43}$/;
const oneTime = () => randomBytes(32).toString('base64url');

// Chromium handles the redirect chain and its cookies. Only the external
// identity provider and Admin responses are fixtures, never the Pages Worker.
export function guestbookAuth({ site, admin, count, privateValues }) {
  const code = oneTime();
  const token = 'test.' + oneTime() + '.fixture';
  const id = crypto.randomUUID();
  privateValues.push(code, token, id);
  let state, challenge, verifier;
  let issued = false,
    redeemed = false;
  const callback = () => site + '/api/auth/callback?' + new URLSearchParams({ code, state });
  const redirect = (location) =>
    new Response(null, {
      status: 307,
      headers: {
        location,
        'cache-control': 'private, no-store',
        'referrer-policy': 'no-referrer',
      },
    });

  function adminPage(request) {
    assert.equal(request.method, 'GET');
    assert(
      !request.headers.has('cookie') && !request.headers.has('referer'),
      'Browser sent private headers to Admin'
    );
    const url = new URL(request.url);
    assert.equal(url.origin, admin);
    if (url.pathname === '/public-auth/signin') {
      count('Admin sign-in');
      assert.equal(url.searchParams.size, 1);
      const destination = url.searchParams.get('callbackUrl');
      assert(destination?.startsWith('/api/v1/public/auth/3d?'), 'Unexpected Admin callback');
      return redirect(admin + destination);
    }
    assert.equal(url.pathname, '/api/v1/public/auth/3d');
    const params = url.searchParams;
    assert.equal(params.size, 3);
    assert.equal(params.get('code_challenge_method'), 'S256');
    assert(
      state && params.get('state') === state && params.get('code_challenge') === challenge,
      'State or S256 challenge did not bind to the flow cookie'
    );
    assert(!issued, 'Repeated code issue');
    issued = true;
    count('Admin code issued');
    return redirect(callback());
  }

  function exchange(body) {
    assert.deepEqual(Object.keys(body).sort(), ['code', 'state', 'verifier']);
    assert(issued && !redeemed, 'Unexpected code redemption');
    assert(
      body.code === code && body.state === state && body.verifier === verifier,
      'Code or proof mismatch'
    );
    redeemed = true;
    return { token, expiresAt: Math.floor(Date.now() / 1000) + 300 };
  }

  function verifyTicket(body) {
    assert(redeemed && body.guestbookToken === token, 'Worker did not send the correct ticket');
  }
  function assertPrivate(value) {
    for (const secret of [code, token, state, verifier, challenge, id]) {
      assert(
        !secret || !value.includes(secret),
        'Guestbook credential or private ID escaped into browser data'
      );
    }
  }

  function checkResponse(path, response) {
    const cookies = response.headers.getSetCookie();
    function read(name, clear = false) {
      const raw = cookies.find((value) => value.startsWith(name + '='));
      assert(raw, 'Expected host cookie');
      const [pair, ...attrs] = raw.split(';').map((v) => v.trim());
      for (const required of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/'])
        assert(attrs.includes(required), 'Missing ' + required);
      assert(!attrs.some((attr) => /^domain=/i.test(attr)), 'Host cookie declared a domain');
      const value = pair.slice(name.length + 1);
      const age = Number(attrs.find((attr) => attr.startsWith('Max-Age='))?.slice(8));
      if (clear) assert(value === '' && age === 0, 'Cookie was not cleared');
      else
        assert(name === flow ? age === 600 : age > 0 && age <= 300, 'Unexpected cookie lifetime');
      return value;
    }
    if (path === '/api/auth/guestbook-start') {
      assert.equal(response.status, 302);
      assert.equal(cookies.length, 1);
      const proof = read(flow).split('.');
      assert(
        proof.length === 2 && proof.every((v) => nonce.test(v)) && proof[0] !== proof[1],
        'Malformed flow cookie'
      );
      [state, verifier] = proof;
      challenge = createHash('sha256').update(verifier).digest('base64url');
      privateValues.push(state, verifier, challenge);
      const destination = new URL(response.headers.get('location'));
      assert(
        destination.origin === admin && destination.pathname === '/public-auth/signin',
        'Wrong sign-in origin'
      );
      count('guestbook login started');
    } else if (path === '/api/auth/callback' && redeemed && cookies.length) {
      assert.equal(cookies.length, 2);
      read(flow, true);
      assert(read(session) === token, 'Browser received a different ticket');
      assert(
        response.headers.get('location') === site + '/guestbook',
        'Callback did not return to a clean wall URL'
      );
      count('guestbook session issued');
    } else if (path === '/api/auth/guestbook-logout') {
      assert.equal(cookies.length, 2);
      read(flow, true);
      read(session, true);
      count('guestbook logout');
    } else assert.equal(cookies.length, 0, 'Unexpected cookie at ' + path);
  }

  async function checkSession(context, signed) {
    const cookies = (await context.cookies(site)).filter((c) => c.name.startsWith('__Host-nau-'));
    assert.equal(cookies.length, signed ? 1 : 0, 'Flow or session cookie leak');
    if (!signed) return;
    const item = cookies[0];
    assert(
      item.name === session &&
        item.value === token &&
        item.domain === new URL(site).hostname &&
        item.secure &&
        item.httpOnly &&
        item.sameSite === 'Lax' &&
        item.path === '/',
      'Unexpected browser session'
    );
  }
  return {
    id,
    adminPage,
    exchange,
    verifyTicket,
    checkResponse,
    checkSession,
    assertPrivate,
    callback,
  };
}
