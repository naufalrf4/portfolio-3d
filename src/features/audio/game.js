import { asset } from '../../shared/assets.js';

// Two independent buses. The radio keeps its own volume and playback state.
export function gameAudio(signal) {
  const buttons = document.querySelectorAll('[data-game-audio]');
  const samples = new Map();
  const voices = new Set(['welcome', 'explore', 'circuit', 'rooftop']);
  const lanes = new Map();
  let context,
    enabled = false;
  function stop(lane) {
    const request = lanes.get(lane);
    lanes.delete(lane);
    if (request?.node) request.node.stop();
  }
  function silence() {
    stop('voice');
    stop('fx');
  }
  function load(name) {
    if (!samples.has(name)) {
      const task = fetch(asset('sounds/' + name + '.mp3'), { signal })
        .then((response) => {
          if (!response.ok) throw new Error('Missing sound');
          return response.arrayBuffer();
        })
        .then((bytes) => context.decodeAudioData(bytes))
        .catch(() => {
          samples.delete(name);
          return null;
        });
      samples.set(name, task);
    }
    return samples.get(name);
  }
  async function cue(name) {
    if (!enabled || document.hidden || signal.aborted) return;
    const voice = voices.has(name),
      lane = voice ? 'voice' : 'fx';
    if (voice && name !== 'circuit' && lanes.has('voice')) return;
    stop(lane);
    const request = { name };
    lanes.set(lane, request);
    const buffer = await load(name);
    if (lanes.get(lane) !== request) return;
    if (!buffer || context.state !== 'running') {
      lanes.delete(lane);
      return;
    }
    const node = context.createBufferSource(),
      gain = context.createGain();
    gain.gain.value = voice ? 0.94 : name === 'select' ? 0.23 : 0.37;
    node.buffer = buffer;
    node.connect(gain).connect(context.destination);
    node.onended = () => {
      node.disconnect();
      gain.disconnect();
      if (lanes.get(lane) === request) lanes.delete(lane);
    };
    request.node = node;
    node.start();
  }
  function state(value, failed = false) {
    enabled = value;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(value));
      button.querySelector('strong').textContent = failed ? 'Unavailable' : value ? 'On' : 'Off';
    }
  }
  async function toggle() {
    if (enabled) {
      silence();
      state(false);
      return;
    }
    try {
      // Never start or fetch audio until a visitor asks for it.
      context ??= new AudioContext();
      await context.resume();
      if (signal.aborted) return;
      state(true);
      cue('welcome');
    } catch {
      state(false, true);
    }
  }
  for (const button of buttons) button.addEventListener('click', toggle, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) silence();
    },
    { signal }
  );
  signal.addEventListener(
    'abort',
    () => {
      silence();
      samples.clear();
      context?.close().catch(() => {});
    },
    { once: true }
  );
  return { cue, silence };
}
