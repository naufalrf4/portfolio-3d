import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindControls } from '../../src/game/controls/controls.js';

function element() {
  const classes = new Set();
  const el = new EventTarget();
  el.classList = {
    add: (key) => classes.add(key),
    toggle(key, active) {
      active ? classes.add(key) : classes.delete(key);
    },
    remove: (key) => classes.delete(key),
    contains: (key) => classes.has(key),
  };
  el.focus = () => {};
  el.emit = (type, properties = {}) => {
    const event = Object.assign(new Event(type, { cancelable: true }), properties);
    el.dispatchEvent(event);
    return event;
  };
  return el;
}

function exercise(run) {
  const saved = ['document', 'window', 'matchMedia', 'navigator'].map((k) => [
    k,
    Object.getOwnPropertyDescriptor(globalThis, k),
  ]);
  const controller = new AbortController();
  const orbit = [],
    actions = [];
  const hero = element(),
    canvas = element(),
    stick = element(),
    mouse = element(),
    doc = element();
  const button = { dataset: { command: 'jump' } };
  hero.closest = () => button;
  hero.querySelector = (s) => (s === '#stick' ? stick : null);
  stick.style = { setProperty() {}, removeProperty() {} };
  stick.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
  stick.setPointerCapture = () => {};
  canvas.requestPointerLock = () => canvas.requestLock?.();
  doc.hasFocus = () => !doc.hidden;
  doc.exitPointerLock = () => {
    doc.pointerLockElement = null;
  };
  try {
    globalThis.document = doc;
    globalThis.window = element();
    mouse.matches = true;
    globalThis.matchMedia = () => mouse;
    Object.defineProperty(globalThis, 'navigator', {
      value: { userActivation: { isActive: true } },
      configurable: true,
    });
    const controls = bindControls(hero, canvas, controller.signal, {
      enabled: () => !hero.inert,
      playing: () => hero.classList.contains('roaming'),
      invalidate() {},
      orbit: (x, y) => orbit.push([x, y]),
      pick: ({ clientX, clientY }) => actions.push([clientX, clientY]),
      ...Object.fromEntries(
        ['jump', 'wave', 'power', 'visit'].map((k) => [k, () => actions.push(k)])
      ),
    });
    run({ hero, canvas, stick, button, doc, mouse, controls, orbit, actions, controller });
  } finally {
    controller.abort();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test('starting play and returning from the HUD capture once without dropping held movement', () => {
  exercise(({ doc, canvas, hero, controls }) => {
    let requests = 0;
    canvas.requestLock = () => {
      requests++;
      doc.pointerLockElement = canvas;
      doc.emit('pointerlockchange');
    };
    const press = (code, repeat = false) => window.emit('keydown', { code, repeat });
    press('KeyL');
    window.emit('click');
    assert.equal(requests, 0, 'no capture while choosing a pilot');
    hero.classList.toggle('roaming', true);
    press('KeyW');
    controls.resume();
    window.emit('click');
    assert.equal(requests, 1);
    assert.equal(controls.input.z, -1);
    press('KeyL', true);
    assert.equal(doc.pointerLockElement, canvas);
    hero.inert = true;
    controls.unlock();
    doc.emit('pointerlockchange');
    window.emit('keyup', { code: 'KeyW' });
    assert.equal(controls.input.z, 0);
    assert.equal(requests, 1);
    hero.inert = false;
    controls.resume();
    assert.equal(requests, 2);
    press('KeyL');
    window.emit('keyup', { code: 'KeyL' });
    window.emit('click');
    assert.equal(doc.pointerLockElement, null);
    assert.equal(hero.classList.contains('aiming'), false);
    assert.equal(requests, 2, 'explicit release survives a HUD click');
    press('KeyL');
    assert.equal(requests, 3);
  });
});

test('a late grant cannot steal focus from a panel and a browser Escape stays released', () => {
  exercise(({ doc, canvas, hero, controls }) => {
    hero.classList.toggle('roaming', true);
    controls.resume();
    hero.inert = true;
    controls.unlock();
    doc.pointerLockElement = canvas;
    doc.emit('pointerlockchange');
    assert.equal(doc.pointerLockElement, null);
    hero.inert = false;
    controls.resume();
    doc.pointerLockElement = canvas;
    doc.emit('pointerlockchange');
    doc.exitPointerLock();
    doc.emit('pointerlockchange');
    window.emit('focus');
    assert.equal(hero.classList.contains('aiming'), false);
    controls.reset();
    controls.resume();
    assert.ok(hero.classList.contains('aiming'));
  });
});

test('a blocked lock falls back to mouse motion without a click, on the canvas only', () => {
  exercise(({ doc, canvas, hero, controls, mouse, orbit }) => {
    hero.classList.toggle('roaming', true);
    const move = { movementX: 3, movementY: 4, pointerType: 'mouse' };
    let requests = 0;
    canvas.requestLock = () => {
      requests++;
      throw new Error('Blocked');
    };
    controls.resume();
    window.emit('click');
    doc.emit('mousemove', move);
    canvas.emit('pointermove', { ...move, pointerType: 'touch' });
    assert.equal(orbit.length, 0);
    canvas.emit('pointermove', move);
    assert.equal(orbit.length, 1);
    assert.equal(requests, 1);
    doc.hidden = true;
    doc.emit('visibilitychange');
    canvas.emit('pointermove', move);
    assert.equal(orbit.length, 1);
    doc.hidden = false;
    navigator.userActivation.isActive = false;
    doc.emit('visibilitychange');
    canvas.emit('pointermove', move);
    assert.equal(orbit.length, 2);
    assert.equal(requests, 1);
    mouse.matches = false;
    mouse.emit('change');
    window.emit('click');
    canvas.emit('pointermove', move);
    assert.equal(orbit.length, 2);
    assert.ok(hero.classList.contains('free-cursor'));
  });
});

test('lock loss before tab blur resumes on focus, then a movement key restores native look', () => {
  exercise(({ doc, canvas, hero, controls, orbit }) => {
    hero.classList.toggle('roaming', true);
    let requests = 0;
    canvas.requestLock = () => {
      requests++;
      doc.pointerLockElement = canvas;
      doc.emit('pointerlockchange');
    };
    controls.resume();
    window.emit('keydown', { code: 'KeyW' });
    doc.exitPointerLock();
    doc.emit('pointerlockchange');
    window.emit('blur');
    assert.equal(controls.input.z, 0);
    navigator.userActivation.isActive = false;
    window.emit('focus');
    canvas.emit('pointermove', { pointerType: 'mouse', movementX: 9, movementY: -2 });
    assert.equal(orbit.length, 1);
    assert.equal(requests, 1);
    navigator.userActivation.isActive = true;
    window.emit('keydown', { code: 'KeyD' });
    assert.equal(requests, 2);
    assert.equal(doc.pointerLockElement, canvas);
    assert.equal(controls.input.x, 1);
    window.emit('keydown', { code: 'KeyL' });
    window.emit('blur');
    window.emit('focus');
    assert.equal(doc.pointerLockElement, null);
    assert.equal(requests, 2);
  });
});

test('cursor recentering before and after acquiring lock never rotates the camera', () => {
  exercise(({ doc, hero, canvas, controls, orbit, controller }) => {
    hero.classList.toggle('roaming', true);
    controls.resume();
    const warp = { clientX: 1298, clientY: 288, movementX: -1298, movementY: -288 };
    const fine = { ...warp, movementX: 2, movementY: -3 };
    doc.pointerLockElement = canvas;
    doc.emit('mousemove', warp);
    doc.emit('pointerlockchange');
    doc.emit('mousemove', warp);
    assert.deepEqual(orbit, []);
    doc.emit('mousemove', fine);
    assert.deepEqual(orbit, [[-2 * 0.135, -3 * 0.115]]);
    doc.exitPointerLock();
    doc.emit('pointerlockchange');
    window.emit('keydown', { code: 'KeyL' });
    doc.pointerLockElement = canvas;
    doc.emit('pointerlockchange');
    doc.emit('mousemove', fine);
    assert.equal(orbit.length, 2, 'a real first pointer movement must not be discarded');
    controller.abort();
    doc.emit('mousemove', fine);
    assert.equal(orbit.length, 2);
  });
});

test('a compositor alternating absolute positions and origin resets cannot flip the camera', () => {
  exercise(({ doc, canvas, hero, controls, orbit }) => {
    hero.classList.toggle('roaming', true);
    controls.resume();
    doc.pointerLockElement = canvas;
    doc.emit('pointerlockchange');
    const origin = { clientX: 0, clientY: 0 };
    doc.emit('mousemove', { ...origin, movementX: 0, movementY: 0 });
    doc.emit('mousemove', { ...origin, movementX: 789, movementY: 587 });
    doc.emit('mousemove', { ...origin, movementX: -789, movementY: -587 });
    assert.equal(doc.pointerLockElement, null);
    doc.emit('pointerlockchange');
    assert.deepEqual(orbit, []);
    canvas.emit('pointermove', { pointerType: 'mouse', movementX: -8, movementY: -15 });
    assert.deepEqual(orbit, [[8 * 0.135, -15 * 0.115]]);
    assert.ok(hero.classList.contains('aiming'));
  });
});

test('a stream of empty lock events falls back without ending mouse look or looping', () => {
  exercise(({ doc, canvas, hero, controls, orbit }) => {
    hero.classList.toggle('roaming', true);
    let attempts = 0;
    canvas.requestLock = () => {
      attempts++;
      doc.pointerLockElement = canvas;
      doc.emit('pointerlockchange');
    };
    controls.resume();
    for (let i = 0; i < 10; i++) doc.emit('mousemove', { movementX: 0, movementY: 0 });
    assert.equal(doc.pointerLockElement, null);
    doc.emit('pointerlockchange');
    assert.ok(hero.classList.contains('aiming'));
    canvas.emit('pointermove', {
      pointerType: 'mouse',
      movementX: 782,
      movementY: 466,
      clientX: 782.5,
      clientY: 466.25,
    });
    assert.deepEqual(orbit, []);
    canvas.emit('pointermove', { pointerType: 'mouse', movementX: 4, movementY: 2 });
    assert.equal(orbit.length, 1);
    controls.unlock();
    controls.resume();
    assert.equal(attempts, 1);
  });
});

test('opening a display waits for the click and never follows a drag, reset or cancellation', () => {
  exercise(({ canvas, hero, controls, actions }) => {
    canvas.setPointerCapture = () => {};
    canvas.getBoundingClientRect = () => ({ x: 10, y: 20, width: 300, height: 400 });
    canvas.clientWidth = 300;
    canvas.clientHeight = 400;
    const tap = { pointerId: 7, pointerType: 'touch', button: 0, clientX: 40, clientY: 60 };
    canvas.emit('pointerdown', tap);
    canvas.emit('pointerup', tap);
    canvas.emit('lostpointercapture', tap);
    assert.deepEqual(actions, []);
    canvas.emit('click', tap);
    canvas.emit('click', tap);
    assert.deepEqual(actions, [[40, 60]]);
    for (const end of ['drag', 'pointercancel', 'reset']) {
      canvas.emit('pointerdown', tap);
      if (end === 'drag') canvas.emit('pointermove', { ...tap, clientY: 94 });
      canvas.emit(end === 'pointercancel' ? end : 'pointerup', tap);
      if (end === 'reset') controls.reset();
      canvas.emit('click', tap);
    }
    assert.equal(actions.length, 1);
    hero.classList.toggle('roaming', true);
    controls.resume();
    const aim = { ...tap, pointerType: 'mouse' };
    canvas.emit('pointerdown', aim);
    canvas.emit('pointerup', aim);
    assert.equal(actions.length, 1);
    canvas.emit('click', aim);
    assert.deepEqual(actions[1], [160, 220]);
  });
});

test('a second finger acts while sprinting, compatibility clicks never double-submit, and release resets the stick', () => {
  exercise(({ hero, stick, button, actions, controls }) => {
    const thumb = { pointerId: 1, clientX: 50, clientY: 95 };
    for (const [i, command] of ['jump', 'wave', 'power', 'visit'].entries()) {
      stick.emit('pointerdown', thumb);
      stick.emit('pointerdown', { ...thumb, pointerId: 3, clientX: 92 });
      button.dataset.command = command;
      const second = { pointerId: 2, pointerType: 'touch', isPrimary: false };
      assert(hero.emit('pointerdown', second).defaultPrevented);
      hero.emit('click', { ...second, detail: 1 });
      assert.equal(actions.length, i + 1);
      assert.equal(actions.at(-1), command);
      assert.deepEqual(controls.input, { x: 0, z: 1, sprint: true });
      stick.emit(['pointercancel', 'pointerup', 'lostpointercapture', 'pointerup'][i], thumb);
      assert.deepEqual(controls.input, { x: 0, z: 0, sprint: false });
    }
    hero.emit('click', { detail: 0 });
    assert.equal(actions.length, 5, 'keyboard activation remains available');
  });
});
