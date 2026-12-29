// The same media element survives all in-app navigation. A manual pause always wins.
const stamp = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

export function radio(root, closeMap) {
  const find = (selector) => root.querySelector(selector);
  const audio = find('audio');
  const deck = find('#deck');
  const expand = find('#expand');
  const toggle = find('#toggle');
  const mute = find('#mute');
  const volume = find('input');
  const meter = find('progress');
  const status = find('[role=status]');
  let stopped = false,
    speaking = false,
    interrupted = false,
    pending = false;
  let fade;
  function show(value) {
    if (value) closeMap();
    deck.hidden = !value;
    expand.setAttribute('aria-expanded', String(value));
    expand.setAttribute('aria-label', value ? 'Close Multiverse Radio' : 'Multiverse Radio');
    if (value) progress();
  }
  function dismiss(event) {
    if (!deck.hidden && !root.contains(event.target)) show(false);
  }
  document.addEventListener('pointerdown', dismiss);
  document.addEventListener('focusin', dismiss);
  function progress() {
    if (deck.hidden) return;
    meter.max = audio.duration || 72;
    meter.value = audio.currentTime;
    find('time').textContent = stamp(audio.currentTime);
    find('.timeline span').textContent = stamp(meter.max);
  }
  function playing() {
    toggle.textContent = audio.paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', audio.paused ? 'Play radio' : 'Pause radio');
    find('.radio').classList.toggle('playing', !audio.paused);
    root.classList.toggle('on-air', !audio.paused && !audio.muted);
  }
  function mix(animate = false) {
    cancelAnimationFrame(fade);
    const target = (Number(volume.value) / 100) * (speaking ? 0.28 : 1);
    if (!animate || audio.paused || document.hidden) {
      audio.volume = target;
      return;
    }
    const from = audio.volume,
      start = performance.now();
    const ramp = (now) => {
      const t = Math.max(0, Math.min(1, (now - start) / (speaking ? 130 : 420)));
      audio.volume = from + (target - from) * t;
      if (t < 1) fade = requestAnimationFrame(ramp);
    };
    fade = requestAnimationFrame(ramp);
  }
  async function start(manual = false) {
    if (document.hidden || pending || !audio.paused || (stopped && !manual)) return;
    status.textContent = '';
    pending = true;
    try {
      if (audio.error) audio.load();
      await audio.play();
    } catch (error) {
      if (error.name === 'AbortError' || (!manual && error.name === 'NotAllowedError')) return;
      stopped = true;
      status.textContent = 'Press play to retry the radio.';
      if (manual) show(true);
    } finally {
      pending = false;
      playing();
    }
  }
  volume.oninput = () => mix();
  mix();
  mute.onclick = () => {
    audio.muted = !audio.muted;
    mute.textContent = audio.muted ? 'Unmute' : 'Mute';
    mute.setAttribute('aria-pressed', String(audio.muted));
    playing();
  };
  expand.onclick = (event) => {
    show(deck.hidden);
    if (!deck.hidden && event.detail === 0) volume.focus({ preventScroll: true });
  };
  function setMusic(enabled) {
    stopped = !enabled;
    if (stopped) {
      interrupted = false;
      audio.pause();
    } else start(true);
  }
  toggle.onclick = () => setMusic(audio.paused && !pending);
  audio.onplay = audio.onpause = playing;
  audio.ontimeupdate = audio.onloadedmetadata = progress;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      interrupted = !audio.paused && !stopped;
      audio.pause();
    } else if (interrupted) {
      interrupted = false;
      start();
    }
  });
  return {
    close: () => show(false),
    music: () => !stopped,
    setMusic,
    start,
    duck(value) {
      if (speaking === value) return;
      speaking = value;
      mix(true);
    },
  };
}
