import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindControls } from '../../src/game/controls/controls.js';

function emit(target, name, fields) {
  const event = Object.assign(new Event(name, { cancelable: true }), fields);
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

test('C, left Ctrl and a second touch trigger one slide, without stealing browser shortcuts', () => {
  const previous = ['document', 'window', 'matchMedia'].map((k) => [
    k,
    Object.getOwnPropertyDescriptor(globalThis, k),
  ]);
  const controller = new AbortController();
  const hero = new EventTarget();
  const canvas = new EventTarget();
  const button = { dataset: { command: 'slide' } };
  hero.querySelector = () => null;
  hero.closest = () => button;
  hero.classList = canvas.classList = {
    toggle() {},
    remove() {},
    contains() {
      return false;
    },
  };
  const actions = [];
  let active = true;
  try {
    globalThis.window = new EventTarget();
    globalThis.matchMedia = () => Object.assign(new EventTarget(), { matches: false });
    globalThis.document = new EventTarget();
    const controls = bindControls(hero, canvas, controller.signal, {
      enabled: () => active,
      invalidate() {},
      slide: () => actions.push('slide'),
      jump: () => actions.push('jump'),
    });
    const press = (code, extra = {}) => emit(window, 'keydown', { code, ...extra });
    press('KeyW');
    assert.ok(press('KeyC'));
    press('KeyC', { repeat: true });
    assert.ok(press('ControlLeft', { ctrlKey: true }));
    assert.ok(press('Space', { ctrlKey: true }));
    assert.ok(!press('KeyC', { ctrlKey: true }));
    assert.ok(!press('ControlRight', { ctrlKey: true }));
    assert.ok(!press('KeyC', { metaKey: true }));
    assert.deepEqual(actions, ['slide', 'slide', 'jump']);
    const touch = { pointerType: 'touch', pointerId: 3, isPrimary: false };
    assert.ok(emit(hero, 'pointerdown', touch));
    emit(hero, 'click', { ...touch, detail: 1 });
    assert.equal(controls.input.z, -1);
    assert.equal(actions.length, 4);
    emit(window, 'blur');
    assert.equal(controls.input.z, 0);
    assert.ok(!press('Space', { ctrlKey: true }));
    active = false;
    assert.ok(!press('KeyC'));
    assert.ok(!emit(hero, 'pointerdown', touch));
    active = true;
    controller.abort();
    assert.ok(!press('KeyC'));
    assert.equal(actions.length, 4);
  } finally {
    controller.abort();
    for (const [key, value] of previous) {
      if (value) Object.defineProperty(globalThis, key, value);
      else delete globalThis[key];
    }
  }
});
