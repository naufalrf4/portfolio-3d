// A panel temporarily borrows the pointer. Only a deliberate release keeps
// the cursor free when play resumes, even if the browser grants a late lock.
export function bindMouseLook(hero, canvas, signal, actions) {
  const fine = matchMedia('(pointer: fine)');
  const locked = () => document.pointerLockElement === canvas;
  const available = () =>
    fine.matches &&
    !document.hidden &&
    document.hasFocus() &&
    actions.playing() &&
    actions.enabled();
  let mode = 'ready';
  let native = false;
  let lockSupported = !!canvas.requestPointerLock;
  let needsGesture = false;
  let emptyMoves = 0;
  let started = 0;
  function setMode(next) {
    mode = next;
    hero.classList.toggle('aiming', mode === 'aim');
    hero.classList.toggle('free-cursor', mode !== 'aim');
  }
  function release(next = 'ready') {
    native = false;
    setMode(next);
    if (locked()) document.exitPointerLock();
  }
  function suspend() {
    if (mode !== 'free') release();
  }
  function resume() {
    if (mode === 'ready' && available()) {
      setMode('aim');
      started = performance.now();
      canvas.focus({ preventScroll: true });
      needsGesture = lockSupported;
    }
    // Focus can return after activation expires. Aim over the canvas now
    // and use the next game gesture for one native request.
    if (mode !== 'aim' || !needsGesture || !navigator.userActivation?.isActive) return;
    needsGesture = false;
    try {
      canvas.requestPointerLock()?.then(
        () => {
          if (signal.aborted && locked()) document.exitPointerLock();
        },
        () => {}
      );
    } catch {
      // Some embedded browsers reject synchronously.
    }
  }
  function toggle() {
    if (mode === 'aim') release('free');
    else if (available()) {
      setMode('ready');
      resume();
    }
  }
  function change() {
    if (!locked()) {
      // Chromium can drop lock before window blur. Wait for that blur or
      // an explicit toggle, so a browser-handled Escape never locks again.
      if (native) release(available() ? 'interrupted' : 'ready');
      return;
    }
    if (mode !== 'aim' || !available()) return release(mode === 'free' ? 'free' : 'ready');
    native = true;
    emptyMoves = 0;
    started = performance.now();
    canvas.focus({ preventScroll: true });
  }
  function turn(e) {
    const { movementX: dx, movementY: dy } = e;
    if ((!dx && !dy) || !actions.enabled()) return;
    // Ignore compositor recenter events without losing a fine first move.
    if (
      Math.hypot(dx, dy) > 64 &&
      (performance.now() - started < 30 ||
        (Math.abs(Math.abs(dx) - e.clientX) < 1 && Math.abs(Math.abs(dy) - e.clientY) < 1))
    )
      return;
    actions.orbit(-dx * 0.135, dy * 0.115);
  }
  setMode('ready');
  document.addEventListener('pointerlockchange', change, { signal });
  document.addEventListener(
    'mousemove',
    (e) => {
      if (!native || !locked()) return;
      // A broken lock can report repeated empty events or alternate a full
      // screen displacement with its inverse at (0, 0). Neither is a turn.
      const originJump =
        e.clientX === 0 && e.clientY === 0 && Math.hypot(e.movementX, e.movementY) > 64;
      emptyMoves = e.movementX || e.movementY ? 0 : emptyMoves + 1;
      if (emptyMoves >= 3 || originJump) {
        native = lockSupported = false;
        document.exitPointerLock();
        return;
      }
      turn(e);
    },
    { signal }
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (mode === 'aim' && !locked() && e.pointerType === 'mouse' && !e.buttons) turn(e);
    },
    { signal }
  );
  window.addEventListener('focus', resume, { signal });
  window.addEventListener('click', resume, { signal });
  window.addEventListener('close', resume, { signal, capture: true });
  fine.addEventListener('change', () => (fine.matches ? resume() : suspend()), { signal });
  signal.addEventListener('abort', () => release(), { once: true });
  return { resume, suspend, toggle, reset: () => release(), aiming: () => mode === 'aim' };
}
