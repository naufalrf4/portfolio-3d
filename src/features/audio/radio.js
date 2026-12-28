// One media element for the document. Route changes only collapse the controls.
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
  const elapsed = find('time');

  function show(value) {
    if (value) closeMap();
    deck.hidden = !value;
    expand.setAttribute('aria-expanded', String(value));
    if (value) progress();
  }
  function progress() {
    if (deck.hidden) return;
    meter.max = audio.duration || 32;
    meter.value = audio.currentTime;
    elapsed.textContent = '0:' + String(Math.floor(audio.currentTime)).padStart(2, '0');
  }
  function playing() {
    toggle.textContent = audio.paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', audio.paused ? 'Play radio' : 'Pause radio');
    find('.radio').classList.toggle('playing', !audio.paused);
  }
  volume.oninput = () => {
    audio.volume = Number(volume.value) / 100;
  };
  volume.oninput();
  mute.onclick = () => {
    audio.muted = !audio.muted;
    mute.textContent = audio.muted ? 'Unmute' : 'Mute';
  };
  expand.onclick = () => show(deck.hidden);
  toggle.onclick = async () => {
    if (!audio.paused) return audio.pause();
    status.textContent = '';
    try {
      if (audio.error) audio.load();
      await audio.play();
    } catch (error) {
      if (error.name === 'AbortError') return;
      status.textContent = 'Audio unavailable. Press play to retry.';
      show(true);
    }
  };
  audio.onplay = audio.onpause = playing;
  audio.ontimeupdate = progress;
  return { close: () => show(false) };
}
