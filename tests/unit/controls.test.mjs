import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindControls } from '../../src/game/controls/controls.js';

function element() {
  const classes = new Set();
  const el = new EventTarget();
  el.classList = {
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
    doc = element();
  const button = { dataset: { command: 'jump' } };
  hero.closest = () => button;
  hero.querySelector = (s) => (s === '#stick' ? stick : null);
  stick.style = { setProperty() {}, removeProperty() {} };
  stick.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
  stick.setPointerCapture = () => {};
  doc.exitPointerLock = () => {
    doc.pointerLockElement = null;
  };
  try {
    globalThis.document = doc;
    globalThis.window = element();
    const controls = bindControls(hero, canvas, controller.signal, {
      enabled: () => true,
      invalidate() {},
      orbit: (x, y) => orbit.push([x, y]),
      ...Object.fromEntries(
        ['jump', 'wave', 'power', 'visit'].map((k) => [k, () => actions.push(k)])
      ),
    });
    run({ hero, canvas, stick, button, doc, controls, orbit, actions, controller });
  } finally {
    controller.abort();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test('mouse look is opt-in while roaming, ignores key repeat and releases on the next L', () => {
  exercise(({ doc, canvas, hero, controls }) => {
    globalThis.matchMedia = () => ({ matches: true });
    Object.defineProperty(globalThis, 'navigator', {
      value: { userActivation: { isActive: true } },
      configurable: true,
    });
    let requests = 0;
    canvas.requestPointerLock = () => {
      requests++;
      doc.pointerLockElement = canvas;
      doc.emit('pointerlockchange');
    };
    const press = (code, repeat = false) => window.emit('keydown', { code, repeat });
    press('KeyL');
    hero.classList.toggle('roaming', true);
    press('KeyW');
    assert.equal(requests, 0);
    assert.equal(controls.input.z, -1);
    press('KeyL');
    assert.equal(requests, 1);
    assert.equal(controls.input.z, 0);
    press('KeyL', true);
    assert.equal(doc.pointerLockElement, canvas);
    press('KeyL');
    assert.equal(doc.pointerLockElement, null);
    assert.equal(hero.classList.contains('aiming'), false);
  });
});

test('cursor recentering before and after acquiring lock never rotates the camera', () => {
  exercise(({ doc, canvas, orbit, controller }) => {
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
    doc.pointerLockElement = canvas;
    doc.emit('pointerlockchange');
    doc.emit('mousemove', fine);
    assert.equal(orbit.length, 2, 'a real first pointer movement must not be discarded');
    controller.abort();
    doc.emit('mousemove', fine);
    assert.equal(orbit.length, 2);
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
