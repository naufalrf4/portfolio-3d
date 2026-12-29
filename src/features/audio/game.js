import { asset } from '../../shared/assets.js';
import { voicePath } from './lines.js';

// Decode on demand. A bounded cache keeps visiting other pilots from pinning
// the entire voice library in memory. Music streams on its own media element.
export function gameAudio(hero, signal, radio) {
  const toggles = document.querySelectorAll('[data-game-audio]');
  const cache = new Map(),
    lanes = new Map();
  let context,
    enabled = true,
    activated = false;
  const listen = (target, event, fn) =>
    target.addEventListener(event, fn, { signal, capture: true });
  function stop(lane) {
    const current = lanes.get(lane);
    if (!current) return;
    lanes.delete(lane);
    if (lane === 'voice') radio.duck(false);
    if (!current.node) return;
    const now = context.currentTime;
    current.gain.gain.setTargetAtTime(0, now, 0.009);
    current.node.stop(now + 0.04);
  }
  function silence() {
    for (const lane of lanes.keys()) stop(lane);
  }
  function load(path) {
    if (cache.has(path)) {
      const clip = cache.get(path);
      cache.delete(path);
      cache.set(path, clip);
      return clip;
    }
    // Two existing paths have new recordings. Avoid a day of stale guidance after deploy.
    const revision = /\/(?:cv|computer)\.mp3$/.test(path)
      ? '?v=3'
      : path.endsWith('/guestbook.mp3')
        ? '?v=2'
        : '';
    const request = fetch(asset(path) + revision, { signal })
      .then((response) => {
        if (!response.ok) throw new Error('Missing sound');
        return response.arrayBuffer();
      })
      .then((bytes) => context.decodeAudioData(bytes))
      .catch(() => {
        if (cache.get(path) === request) cache.delete(path);
        return null;
      });
    cache.set(path, request);
    if (cache.size > 16) cache.delete(cache.keys().next().value);
    return request;
  }
  function state(value, failed = false) {
    enabled = value;
    for (const button of toggles) {
      button.setAttribute('aria-pressed', String(value));
      button.querySelector('strong').textContent = failed ? 'Unavailable' : value ? 'On' : 'Off';
    }
  }
  function resume() {
    try {
      context ??= new AudioContext();
      if (context.state !== 'running') context.resume().catch(() => state(false, true));
    } catch {
      state(false, true);
    }
  }
  function activate(event) {
    if (!event.isTrusted || event.ctrlKey || event.metaKey || event.altKey) return;
    const start = event.target.closest?.(
      '#begin,#explore-room,#tour,[data-arcade] button,[data-arcade] canvas'
    );
    if (hero.inert && !start) return;
    if (event.type === 'keydown') {
      if (
        !/^(Arrow|Key[WEASDFMRVC]|Space|Enter)/.test(event.code) ||
        event.target.closest?.('input,textarea,select,a') ||
        (!start && !hero.contains(event.target) && event.target.closest?.('button'))
      )
        return;
    } else if (!hero.contains(event.target) && !start) return;
    activated = true;
    if (!event.target.closest?.('#tour')) radio.start();
    if (enabled && context?.state !== 'running') resume();
  }
  // Mobile browsers can grant activation only at the end of a tap.
  for (const type of ['pointerdown', 'touchend', 'keydown', 'click'])
    listen(document, type, activate);
  for (const toggle of toggles)
    listen(toggle, 'click', () => {
      state(!enabled);
      if (!enabled) return silence();
      activated = true;
      resume();
      cue('select');
    });
  state(true);
  async function play(path, lane, volume, rate = 1) {
    if (!enabled || !activated || !context || signal.aborted || document.hidden) return;
    stop(lane);
    const current = {};
    lanes.set(lane, current);
    const buffer = await load(path);
    if (lanes.get(lane) !== current) return;
    if (!buffer || context.state !== 'running') {
      lanes.delete(lane);
      return;
    }
    const node = context.createBufferSource(),
      gain = context.createGain();
    node.buffer = buffer;
    node.playbackRate.value = rate;
    gain.gain.value = volume;
    node.connect(gain).connect(context.destination);
    node.onended = () => {
      node.disconnect();
      gain.disconnect();
      if (lanes.get(lane) !== current) return;
      lanes.delete(lane);
      if (lane === 'voice') radio.duck(false);
    };
    current.node = node;
    current.gain = gain;
    if (lane === 'voice') radio.duck(true);
    node.start();
  }
  function cue(name, level = 0.33, lane = 'fx', rate = 1) {
    return play('audio/fx/' + name + '.mp3', lane, level, rate);
  }
  listen(document, 'visibilitychange', () => {
    if (document.hidden) {
      silence();
      context?.suspend().catch(() => {});
    } else if (activated && enabled) resume();
  });
  signal.addEventListener(
    'abort',
    () => {
      silence();
      cache.clear();
      context?.close().catch(() => {});
    },
    { once: true }
  );
  return { cue, silence, stop, say: (pilot, clip) => play(voicePath(pilot, clip), 'voice', 0.94) };
}
