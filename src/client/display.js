// The document owns fullscreen so dialogs, readers and the HUD stay with the city.
export function setupDisplay(clearInput) {
  const portrait = matchMedia('(orientation: portrait)');
  portrait.addEventListener('change', clearInput);
  const root = document.documentElement;
  const native = root.requestFullscreen && document.exitFullscreen;
  const enter = native ? root.requestFullscreen : root.webkitRequestFullscreen;
  const exit = native ? document.exitFullscreen : document.webkitExitFullscreen;
  const available = native ? document.fullscreenEnabled : document.webkitFullscreenEnabled;
  if (!enter || !exit || available === false) {
    if (navigator.standalone === false) document.getElementById('home-screen-tip').hidden = false;
    return;
  }

  const buttons = document.querySelectorAll('[data-fullscreen]');
  const active = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  let notice, timer;
  function clearNotice() {
    clearTimeout(timer);
    if (notice) notice.hidden = true;
  }
  function sync() {
    clearNotice();
    const full = active();
    const label = full ? 'Exit fullscreen' : 'Enter fullscreen';
    for (const button of buttons) {
      button.hidden = false;
      button.title = label;
      button.setAttribute('aria-label', label);
      button.toggleAttribute('data-expanded', full);
      button.querySelector('span').textContent = full ? 'Exit' : 'Fullscreen';
    }
  }
  function denied() {
    clearNotice();
    const parent = document.querySelector('dialog[open]') || document.querySelector('header');
    notice = parent.querySelector('[data-display-status]');
    if (!notice) return;
    notice.textContent = active()
      ? 'Use your browser controls to exit fullscreen.'
      : 'Fullscreen is unavailable here. You can keep playing.';
    notice.hidden = false;
    timer = setTimeout(clearNotice, 4200);
  }
  async function toggle() {
    clearInput();
    try {
      if (active()) await exit.call(document);
      else await enter.call(root);
    } catch {
      denied();
    }
  }

  for (const button of buttons) button.addEventListener('click', toggle);
  document.addEventListener(native ? 'fullscreenchange' : 'webkitfullscreenchange', sync);
  document.addEventListener(native ? 'fullscreenerror' : 'webkitfullscreenerror', denied);
  sync();
}
