import { clamp } from './movement.js';
import { bindMouseLook } from './mouse-look.js';

// A single input state feeds the fixed-step controller. Native controls keep
// their own Enter, Space and arrow behaviour while focused.
export function bindControls(hero, canvas, signal, actions) {
  const keys = new Set();
  const stick = hero.querySelector('#stick');
  const pointers = new Map();
  let axisX = 0,
    axisZ = 0,
    thumb = null,
    drag = null,
    tap = null,
    pinch = 0;
  const input = { x: 0, z: 0, sprint: false };
  const on = (el, type, fn, options) => el.addEventListener(type, fn, { signal, ...options });
  const look = bindMouseLook(hero, canvas, signal, actions);
  function unlock() {
    look.suspend();
    clear();
  }
  signal.addEventListener('abort', clear, { once: true });
  function sync() {
    input.x = axisX + Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    input.z = axisZ + Number(keys.has('KeyS')) - Number(keys.has('KeyW'));
    input.sprint =
      keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(axisX, axisZ) > 0.9;
    actions.invalidate();
  }
  function center() {
    thumb = null;
    axisX = axisZ = 0;
    stick?.style.removeProperty('--dx');
    stick?.style.removeProperty('--dy');
    sync();
  }
  function clear() {
    keys.clear();
    pointers.clear();
    drag = null;
    tap = null;
    pinch = 0;
    canvas.classList.remove('held');
    center();
  }
  function joystick(e) {
    if (e.pointerId !== thumb) return;
    const box = stick.getBoundingClientRect();
    const x = (e.clientX - box.left - box.width * 0.5) / (box.width * 0.35);
    const z = (e.clientY - box.top - box.height * 0.5) / (box.height * 0.35);
    const radius = Math.hypot(x, z);
    axisX = radius < 0.12 ? 0 : x / Math.max(1, radius);
    axisZ = radius < 0.12 ? 0 : z / Math.max(1, radius);
    stick.style.setProperty('--dx', axisX * 32 + 'px');
    stick.style.setProperty('--dy', axisZ * 32 + 'px');
    sync();
  }
  if (stick) {
    on(stick, 'pointerdown', (e) => {
      if (!actions.enabled() || thumb !== null) return;
      thumb = e.pointerId;
      stick.setPointerCapture(thumb);
      joystick(e);
    });
    on(stick, 'pointermove', joystick);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      on(stick, type, (e) => {
        if (e.pointerId === thumb) center();
      });
    }
    on(stick, 'contextmenu', (e) => e.preventDefault());
  }
  const keyMap = {
    ArrowLeft: () => actions.orbit(-15, 0),
    ArrowRight: () => actions.orbit(15, 0),
    ArrowUp: () => actions.orbit(0, 6),
    ArrowDown: () => actions.orbit(0, -6),
    Equal: () => actions.zoom(-0.38),
    Minus: () => actions.zoom(0.38),
    Space: actions.jump,
    KeyC: actions.slide,
    ControlLeft: actions.slide,
    KeyE: actions.visit,
    KeyR: actions.power,
    KeyV: actions.wave,
    KeyF: actions.fly,
    KeyQ: actions.next,
    KeyL: look.toggle,
    KeyM: actions.map,
    BracketLeft: actions.earlier,
    BracketRight: actions.later,
    Home: actions.reset,
  };
  on(window, 'keydown', (e) => {
    const key = e.code;
    // Allow a jump before the slide key is released. All other Ctrl chords
    // retain their browser behaviour, including copy and zoom.
    const slideKey = key === 'ControlLeft' || (key === 'Space' && keys.has('ControlLeft'));
    if (e.defaultPrevented || (e.ctrlKey && !slideKey) || e.metaKey || e.altKey) return;
    if ((key === 'Escape' || key === 'Tab') && look.aiming()) {
      look.toggle();
      return;
    }
    if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (!actions.enabled()) {
      if (key === 'KeyM' && !e.repeat && hero.classList.contains('mapping')) {
        e.preventDefault();
        actions.map(false);
        hero.querySelector('.map-toggle').focus();
      }
      return;
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'].includes(key)) {
      if (!keys.has(key)) {
        keys.add(key);
        look.resume();
        sync();
      }
      return;
    }
    if (e.target.closest?.('button,a') && (key === 'Space' || key === 'Enter')) return;
    if (/^Digit[1-6]$/.test(key) && !e.repeat) {
      actions.select(Number(key.at(-1)) - 1);
      return;
    }
    if (key === 'Enter' && e.target === canvas) {
      if (e.repeat) return;
      if (hero.classList.contains('roaming')) actions.openItem();
      else actions.next();
      return;
    }
    if (!Object.hasOwn(keyMap, key)) return;
    if (key === 'ControlLeft' && (input.x || input.z)) keys.add(key);
    e.preventDefault();
    if (!e.repeat || key.startsWith('Arrow')) keyMap[key]();
  });
  on(window, 'keyup', (e) => {
    if (keys.delete(e.code)) sync();
    look.resume();
  });
  on(window, 'blur', unlock);
  on(document, 'visibilitychange', () => (document.hidden ? unlock() : look.resume()));
  function separation() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  on(canvas, 'pointerdown', (e) => {
    if (e.button !== 0 || pointers.size >= 2 || !actions.enabled()) return;
    tap = null;
    if (look.aiming() && e.pointerType === 'mouse') {
      const box = canvas.getBoundingClientRect();
      tap = { id: e.pointerId, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    const point = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, point);
    if (pointers.size === 2) {
      pinch = separation();
      drag = null;
      return;
    }
    drag = { ...point, id: e.pointerId, moved: false };
    canvas.classList.add('held');
  });
  on(canvas, 'pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;
    if (pointers.size === 2) {
      const distance = separation();
      actions.zoom((pinch - distance) * 0.015);
      pinch = distance;
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
    if (drag.moved)
      actions.orbit((-dx * 240) / canvas.clientWidth, (dy * 115) / canvas.clientHeight);
  });
  function release(e) {
    if (e.type === 'pointercancel' && tap?.id === e.pointerId) tap = null;
    if (!pointers.delete(e.pointerId)) return;
    if (drag?.id === e.pointerId && e.type === 'pointerup' && !drag.moved) {
      tap = { id: e.pointerId, clientX: e.clientX, clientY: e.clientY };
    }
    drag = null;
    canvas.classList.remove('held');
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    on(canvas, type, release);
  // Opening a reader on pointerup can retarget the browser's subsequent
  // click to a link in the newly opened panel.
  on(canvas, 'click', (e) => {
    const hit = tap;
    tap = null;
    if (!hit || e.button !== 0 || !actions.enabled()) return;
    if (e.pointerId === undefined || e.pointerId === hit.id) actions.pick(hit);
  });
  on(
    canvas,
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey || !actions.enabled()) return;
      e.preventDefault();
      actions.zoom(clamp(e.deltaY, -100, 100) * 0.0045);
    },
    { passive: false }
  );
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  // A second finger on the HUD does not produce a click while the first
  // controls the stick. Fire the action on contact, keep keyboard clicks.
  const touchCommands = new Set(['jump', 'slide', 'power', 'wave', 'visit']);
  let pressed;
  on(hero, 'pointerdown', (e) => {
    const button = e.target.closest('button[data-command]');
    if (e.pointerType !== 'touch' || !button || button.disabled || !actions.enabled()) return;
    const command = button.dataset.command;
    if (!touchCommands.has(command)) return;
    e.preventDefault();
    pressed = { button, id: e.pointerId, at: performance.now() };
    actions[command]();
  });
  on(hero, 'click', (e) => {
    const control = e.target.closest('button[data-command]');
    if (!control) return;
    if (
      pressed?.button === control &&
      e.detail > 0 &&
      (e.pointerId === pressed.id ||
        e.sourceCapabilities?.firesTouchEvents ||
        (e.pointerId === undefined && performance.now() - pressed.at < 650))
    ) {
      pressed = null;
      return;
    }
    const command = control.dataset.command;
    if (command === 'left' || command === 'right') actions.orbit(command === 'left' ? -24 : 24, 0);
    else if (Object.hasOwn(actions, command)) actions[command]();
  });
  return {
    input,
    clear,
    unlock,
    resume: look.resume,
    reset() {
      clear();
      look.reset();
    },
  };
}
