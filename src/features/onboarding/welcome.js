export function welcome(hero, signal, sound) {
  const dialog = document.querySelector('#welcome');
  const enter = hero.querySelector('.enter');
  const begin = dialog.querySelector('#begin');
  const badge = hero.querySelector('.earth');
  let introduced = false,
    transition,
    hide;
  const on = (node, event, fn) => node.addEventListener(event, fn, { signal });
  function change({ id, name, city, earth, ability }, animate) {
    const code = 'EARTH-' + earth;
    badge.querySelector('strong').textContent = code;
    badge.querySelector('small').textContent = city;
    hero.querySelector('.callsign span').textContent = ability;
    dialog.querySelector('.sector').textContent = code + ' / ' + city;
    dialog.querySelector('.move-name').textContent = ability;
    dialog.querySelector('.pilot-tag').textContent = name;
    dialog.style.setProperty('--face', id * 20 + '%');
    transition?.cancel();
    clearTimeout(hide);
    if (animate === null) return;
    sound.cue('switch');
    badge.classList.add('show');
    hide = setTimeout(() => badge.classList.remove('show'), 1850);
    if (!animate) return;
    transition = badge.animate(
      [
        { transform: 'translateX(50%) skew(-18deg)', opacity: 0 },
        { transform: 'translateX(-6%) skew(5deg) scale(1.16)', opacity: 1, offset: 0.29 },
        { transform: 'scale(1.09)', offset: 0.56 },
        { transform: 'none' },
      ],
      { duration: 760, easing: 'cubic-bezier(.2,.8,.25,1)' }
    );
  }
  on(enter, 'click', (event) => {
    if (introduced) {
      sound.cue('explore');
      return;
    }
    event.stopPropagation();
    dialog.showModal();
    dialog.scrollTop = 0;
    if (!begin.disabled) begin.focus({ preventScroll: true });
  });
  on(begin, 'click', () => {
    introduced = true;
    dialog.close();
    enter.click();
  });
  on(dialog.querySelector('.cancel-start'), 'click', () => dialog.close());
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(hide);
      transition?.cancel();
      dialog.close();
    },
    { once: true }
  );
  return {
    change,
    ready() {
      begin.disabled = false;
      begin.textContent = 'Start →';
    },
    offline() {
      hero.classList.add('offline');
      if (dialog.open) {
        dialog.close();
        hero.querySelector('.role-work').focus({ preventScroll: true });
      }
    },
  };
}
