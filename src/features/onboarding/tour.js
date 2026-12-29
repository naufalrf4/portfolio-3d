const seenKey = 'nau:tour:v1';

// One native dialog belongs to the document. The app owns playback and navigation.
export function setupTour({ onOpen, onClose, music, setMusic, cue }) {
  const dialog = document.querySelector('#tour');
  const panels = [...dialog.querySelectorAll('[data-tour-slide]')];
  const back = dialog.querySelector('[data-tour-back]');
  const next = dialog.querySelector('[data-tour-next]');
  const audio = dialog.querySelector('[data-tour-music]');
  const skip = dialog.querySelector('[data-tour-skip]');
  let index, activated, automatic;

  function show(step) {
    index = step;
    dialog.dataset.step = String(step + 1);
    panels.forEach((panel, i) => (panel.hidden = i !== step));
    dialog.querySelector('[data-tour-count]').textContent = step + 1 + ' / ' + panels.length;
    back.hidden = step === 0;
    next.querySelector('span').textContent = step < panels.length - 1 ? 'Next' : 'Choose pilot';
    dialog.scrollTop = 0;
    if (dialog.open && step === 0) next.focus({ preventScroll: true });
  }

  function indicate(enabled) {
    audio.setAttribute('aria-pressed', String(enabled));
    audio.querySelector('span').textContent = enabled ? 'on' : 'off';
  }

  function open() {
    if (dialog.open) return;
    onOpen();
    activated = false;
    automatic = false;
    indicate(music());
    show(0);
    dialog.showModal();
    next.focus({ preventScroll: true });
  }

  function close() {
    if (!dialog.open) return;
    dialog.close();
    onClose();
  }

  function finish() {
    try {
      localStorage.setItem(seenKey, 'done');
    } catch {
      // Private browsing may allow play without persistent storage.
    }
    close();
    const selector = automatic ? '.roles button[aria-pressed="true"]' : '#help';
    document.querySelector(selector)?.focus({ preventScroll: true });
  }

  function act(event, button) {
    if (!dialog.open) return;
    if (event.isTrusted && (!activated || button === audio)) {
      const enabled = button === audio ? !music() : music();
      setMusic(enabled);
      indicate(enabled);
      activated = true;
    }
    if (button === audio) return;
    if (button === skip) return finish();
    if (button === next && index === panels.length - 1) {
      cue('start');
      return finish();
    }
    if (button !== next && (button !== back || back.hidden)) return;
    cue('slide');
    show(index + (button === next ? 1 : -1));
  }

  dialog.addEventListener('click', (event) => {
    event.stopPropagation();
    act(event, event.target.closest('button'));
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    act(event, skip);
  });
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowRight' && index < panels.length - 1) act(event, next);
    if (event.key === 'ArrowLeft') act(event, back);
  });

  function firstVisit() {
    if (document.body.dataset.route !== '/') return;
    try {
      if (localStorage.getItem(seenKey) === 'done') return;
    } catch {}
    open();
    automatic = true;
  }

  return { open, close, firstVisit };
}
