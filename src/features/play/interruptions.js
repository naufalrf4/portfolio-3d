// A settings panel can cover a game without moving focus (especially on touch).
export function interrupted() {
  return (
    document.hidden ||
    !!document.querySelector(
      '#controls:not([hidden]), #deck:not([hidden]), #nav.open, dialog[open]'
    )
  );
}

export function onInterruption(host, signal, pause) {
  // Re-align the whole board when the toolbar moves. Ordinary browser bar
  // resizes should not stop a run or steal the player's scroll position.
  const reframe = () => {
    pause();
    if (host.dataset.state === 'paused')
      host.closest('[data-arcade]')?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  matchMedia('(orientation: landscape)').addEventListener('change', reframe, { signal });
  const native = document.documentElement.requestFullscreen && document.exitFullscreen;
  document.addEventListener(native ? 'fullscreenchange' : 'webkitfullscreenchange', reframe, {
    signal,
  });
  const check = () => {
    if (interrupted()) pause();
  };
  const panels = new MutationObserver(check);
  for (const panel of document.querySelectorAll('#controls, #deck, #nav, dialog')) {
    panels.observe(panel, { attributes: true, attributeFilter: ['hidden', 'class', 'open'] });
  }
  signal.addEventListener('abort', () => panels.disconnect(), { once: true });
  window.addEventListener('blur', pause, { signal });
  document.addEventListener('visibilitychange', check, { signal });
  document.addEventListener(
    'focusin',
    (event) => {
      if (!host.contains(event.target)) pause();
    },
    { signal }
  );
}
