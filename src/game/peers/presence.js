import { stops } from '../../shared/paths.js';

const roomId = 'nauatdev-city';
const page = { roomId, pagePath: '/', pageLabel: '3D' };
const offstage = {
  x: 0.5,
  y: 0.5,
  isTouching: false,
  sectionId: 'n1.hidden',
  sectionLabel: 'Off stage',
};
const heartbeat = 5000;
const ttl = 15000;
const west = -40,
  east = 40,
  north = -55,
  south = 35;
const width = (east - west) * 100,
  depth = (south - north) * 100;
const validId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(id);
const between = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;

// The existing cursor protocol carries x/z in its unit square. Centimetres and
// whole degrees prevent idle floating-point noise from becoming network traffic.
function encode(state, role) {
  if (state.hidden || state.falling || state.travelling === false) return offstage;
  const { x, y, z, heading, speed = 0, area, cyber, flight, power = 0, wave = 0 } = state;
  if (
    !between(x, west, east) ||
    !between(z, north, south) ||
    !between(y, 0, 8) ||
    !between(power, 0, 1) ||
    !between(wave, 0, 1) ||
    !Number.isFinite(speed) ||
    !Number.isFinite(heading) ||
    !Number.isInteger(area) ||
    !between(area, 0, 12) ||
    !Number.isInteger(role) ||
    !between(role, 0, 5) ||
    typeof cyber !== 'boolean' ||
    (cyber && area !== 2)
  )
    return null;
  const degrees = (Math.round(((heading % (2 * Math.PI)) * 180) / Math.PI) + 360) % 360;
  const fields = ['n1', role, area, +cyber, degrees, Math.round(y * 100), +Boolean(flight)];
  const skill = Math.round(power * 100),
    greeting = Math.round(wave * 100);
  if (skill || greeting) fields.push(skill, greeting);
  return {
    x: Math.round((x - west) * 100) / width,
    y: Math.round((z - north) * 100) / depth,
    isTouching: speed > 0.01 || Boolean(state.leap && y > 0),
    sectionId: fields.join('.'),
    sectionLabel: cyber ? 'Computer' : (stops[area]?.name ?? 'Rooftop'),
  };
}

// Keep the n1 wire shape. A moving outdoor pose can continue over a gap only
// after a supported sample. Echo's longest jump is 1.46 s and peaks at 2.91 m.
export function continuesJump(previous, peer, now) {
  if (
    !previous ||
    !peer.moving ||
    peer.cyber ||
    !peer.area ||
    peer.transit ||
    !between(peer.y, 0.01, 3)
  )
    return false;
  const { peer: last, at, departed } = previous;
  if (last.id !== peer.id || last.cyber || last.area !== peer.area || last.transit) return false;
  if (departed != null && (now - departed > 1600 || now - at > 500)) return false;
  // Allow a delayed packet, but never extrapolate a peer into the void.
  const distance = Math.hypot(peer.x - last.x, peer.z - last.z);
  return distance <= Math.min(3.2, 0.9 + (now - at) * 0.01);
}

function decode(p, self) {
  if (
    !validId(p?.id) ||
    p.id === self ||
    p.roomId !== roomId ||
    p.pagePath !== '/' ||
    p.pageLabel !== '3D' ||
    !between(p.x, 0, 1) ||
    !between(p.y, 0, 1) ||
    typeof p.isTouching !== 'boolean' ||
    typeof p.sectionId !== 'string' ||
    p.sectionId.length > 48
  )
    return null;
  const fields =
    /^n1\.([0-5])\.([0-9]|1[0-2])\.([01])\.(\d{1,3})\.(\d{1,3})\.([01])(?:\.(\d{1,3})\.(\d{1,3}))?$/.exec(
      p.sectionId
    );
  if (!fields) return null;
  const [, role, area, cyber, degrees, height, portal] = fields.map(Number);
  const power = Number(fields[7] ?? 0),
    wave = Number(fields[8] ?? 0);
  if (degrees > 359 || height > 800 || (cyber && area !== 2) || power > 100 || wave > 100)
    return null;
  return {
    id: p.id,
    role,
    area,
    cyber: Boolean(cyber),
    x: (Math.round(p.x * width) + west * 100) / 100,
    y: height / 100,
    z: (Math.round(p.y * depth) + north * 100) / 100,
    heading: ((degrees > 180 ? degrees - 360 : degrees) * Math.PI) / 180,
    moving: p.isTouching,
    transit: Boolean(portal),
    power: power / 100,
    wave: wave / 100,
  };
}

function allowedSocket(value) {
  if (typeof value !== 'string') return false;
  return (
    value === 'wss://admin.naufalrf.net/presence/ws' ||
    /^ws:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?\/(?:presence\/)?ws$/.test(value)
  );
}

/** One anonymous participant per mounted world. The renderer only receives
 * validated remote poses. Neither tab identity nor movement is persisted. */
export function connectPresence({ socket = '', onChange, signal }) {
  const local = socket === '';
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
  const identity = {
    ...page,
    clientId: id,
    name: 'Nau ' + id.slice(0, 4).toUpperCase(),
    color: '#6efff6',
  };
  const peers = new Map();
  let latest = offstage;
  let status, previous, transport, attempt, self, sent, queued, beat, deadline, retry;
  let disposed = false,
    lastPong = 0,
    sendAfter = 0,
    joining = false,
    ping = false;

  function report(next = status) {
    const players = Array.from(peers.values(), (entry) => entry.player);
    const key = JSON.stringify(players);
    if (next === status && key === previous) return;
    status = next;
    previous = key;
    onChange({ status, players });
  }

  function disconnect() {
    clearTimeout(queued);
    clearTimeout(deadline);
    clearTimeout(retry);
    clearInterval(beat);
    attempt?.abort();
    const old = transport;
    transport = attempt = self = queued = sent = null;
    ping = joining = false;
    peers.clear();
    if (!old) return;
    old.onmessage = null;
    if (!local) old.onopen = old.onclose = old.onerror = null;
    try {
      if (local) old.postMessage({ type: 'leave', id });
      else if (old.readyState === 1) old.send('{"type":"leave"}');
    } catch {
      /* A lost transport cannot deliver a final leave. */
    }
    old.close();
  }

  function lost() {
    disconnect();
    if (!disposed && !document.hidden) retry = setTimeout(start, heartbeat);
    report('offline');
  }

  // One trailing timer for movement, joins and heartbeats together. Sending a
  // ping never discards a final "stopped" pose queued during the same frame.
  function flush() {
    if (!transport || queued || (!joining && !self)) return;
    const type = joining ? 'join' : ping ? 'ping' : latest !== sent ? 'move' : null;
    if (!type) return;
    const wait = sendAfter - performance.now();
    if (wait > 0) {
      queued = setTimeout(() => {
        queued = null;
        flush();
      }, Math.ceil(wait));
      return;
    }
    try {
      if (local) {
        transport.postMessage({ type, id, payload: { ...page, id, ...latest } });
      } else {
        const payload =
          type === 'join' ? { ...identity, ...latest } : type === 'move' ? latest : undefined;
        transport.send(JSON.stringify({ type, payload }));
      }
    } catch {
      lost();
      return;
    }
    sendAfter = performance.now() + 80;
    if (type === 'ping') ping = false;
    else {
      sent = latest;
      joining = false;
    }
    flush();
  }

  function publish(state, role) {
    if (disposed || !state) return;
    const pose = encode(state, role);
    if (!pose) return;
    const same = (p) =>
      p &&
      p.sectionId === pose.sectionId &&
      p.x === pose.x &&
      p.y === pose.y &&
      p.isTouching === pose.isTouching;
    if (same(latest)) return;
    latest = same(sent) ? sent : pose;
    flush();
  }

  function receiveLocal({ data }) {
    if (!validId(data?.id) || data.id === id) return;
    if (data.type === 'leave') {
      if (peers.delete(data.id)) report();
      return;
    }
    if (!['join', 'ping', 'move'].includes(data.type) || data.payload?.id !== data.id) return;
    const player = decode(data.payload, id);
    if (player && (peers.size < 199 || peers.has(player.id))) {
      peers.set(player.id, { player, seen: Date.now() });
    } else if (data.payload.roomId === roomId && data.payload.sectionId === offstage.sectionId) {
      peers.delete(data.id);
    } else return;
    if (data.type === 'join') {
      sent = null; // Let a newly opened tab discover a stationary visitor immediately.
      flush();
    }
    report();
  }

  function receiveServer({ data }) {
    if (typeof data !== 'string' || data.length > 256000 || data.startsWith('{"type":"overview"'))
      return;
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    const p = msg?.payload;
    if (msg?.type === 'welcome') {
      // A saturated server can redirect an unknown room to public-home.
      if (p?.roomId !== roomId || !validId(p.selfId)) return lost();
      clearTimeout(deadline);
      lastPong = Date.now();
      self = p.selfId;
      report('online');
      flush();
    } else if (msg?.type === 'pong') lastPong = Date.now();
    else if (msg?.type === 'rejoin') {
      self = null;
      peers.clear();
      report('connecting');
      joining = true;
      flush();
    } else if (msg?.type === 'state' && self && Array.isArray(p?.participants)) {
      if (p.participants.length > 200) return;
      peers.clear();
      for (const entry of p.participants) {
        const player = decode(entry, self);
        if (player && between(entry.lastSeen, Date.now() - ttl, Date.now() + heartbeat))
          peers.set(player.id, { player });
      }
      report();
    }
  }

  function tick() {
    const now = Date.now();
    if (!local && now - lastPong >= ttl) return lost();
    // The server prunes idle sockets and broadcasts the remaining room.
    // Local tabs have no server, so each listens for missed heartbeats.
    if (local) {
      const before = peers.size;
      for (const [key, entry] of peers) if (now - entry.seen >= ttl) peers.delete(key);
      if (peers.size !== before) report();
    }
    ping = true;
    flush();
  }

  async function start() {
    if (disposed || attempt || document.hidden) return;
    if (location.protocol === 'file:' || (!local && !allowedSocket(socket)))
      return report('offline');
    const session = new AbortController();
    attempt = session;
    try {
      if (local) {
        transport = new BroadcastChannel(roomId);
        transport.onmessage = receiveLocal;
        self = id;
        joining = true;
        beat = setInterval(tick, heartbeat);
        report('local');
        flush();
        return;
      }
      report('connecting');
      if (attempt !== session) return;
      const url = socket.replace(/^ws/, 'http').replace(/\/ws$/, '/health');
      deadline = setTimeout(lost, 1500);
      const res = await fetch(url, {
        signal: session.signal,
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
      });
      if (attempt !== session) return;
      if (!res.ok) return lost();
      clearTimeout(deadline);
      deadline = setTimeout(lost, heartbeat);
      transport = new WebSocket(socket);
      transport.onopen = () => {
        joining = true;
        lastPong = Date.now();
        beat = setInterval(tick, heartbeat);
        flush();
      };
      transport.onmessage = receiveServer;
      transport.onerror = transport.onclose = lost;
    } catch {
      if (attempt !== session) return;
      if (!local) return lost();
      disconnect();
      report('offline');
    }
  }

  function suspend() {
    disconnect();
    report('offline');
  }
  function visibility() {
    if (document.hidden) suspend();
    else start();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    document.removeEventListener('visibilitychange', visibility);
    globalThis.removeEventListener?.('pagehide', suspend);
    globalThis.removeEventListener?.('pageshow', start);
    signal?.removeEventListener('abort', dispose);
    disconnect();
  }
  if (!signal?.aborted) {
    document.addEventListener('visibilitychange', visibility);
    globalThis.addEventListener?.('pagehide', suspend);
    globalThis.addEventListener?.('pageshow', start);
    signal?.addEventListener('abort', dispose, { once: true });
    visibility();
  } else disposed = true;
  return { publish, dispose };
}
