import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { briefings, greetings, voicePath } from '../../src/features/audio/lines.js';
import { travelAudio } from '../../src/features/audio/travel.js';
import { createMovement } from '../../src/game/controls/movement.js';
import { platforms } from '../../src/game/environment/district.js';
import { stops, tour } from '../../src/shared/paths.js';
import { pilots } from '../../src/shared/pilots.js';

function setup() {
  const sfx = [],
    calls = [];
  const movement = createMovement(platforms, []);
  const comms = travelAudio(
    {
      cue(name) {
        sfx.push(name);
      },
      stop() {},
    },
    (pilot, line) => calls.push([pilot.name, line.clip]),
    () => {}
  );
  return {
    movement,
    state: movement.state,
    sfx,
    calls,
    update: (pilot = pilots[0], walking = false) => comms.update(movement.state, pilot, walking),
  };
}

test('each pilot has an individual greeting and a matching recorded line for every site', () => {
  const routes = [...stops.map(({ path }) => path), '/computer'];
  assert.deepEqual(Object.keys(briefings).sort(), routes.sort());
  assert.equal(new Set(greetings).size, pilots.length);
  const voiceFiles = new Set();
  for (const pilot of pilots) {
    assert.ok(greetings[pilot.id]);
    for (const clip of ['hello', ...routes.map((path) => briefings[path].clip)]) {
      const file = voicePath(pilot, clip);
      assert.ok(existsSync(new URL('../../public/assets/' + file, import.meta.url)), file);
      voiceFiles.add(file);
    }
  }
  assert.equal(voiceFiles.size, (routes.length + 1) * pilots.length);
});

test('every travel mode waits for landing, including the halfway portal handover', () => {
  const { movement, state, calls, update, sfx } = setup();
  for (const p of pilots) {
    const to = tour[p.id + 1];
    movement.fly(to, false, p.id);
    const half = state.flight.duration / 2;
    movement.tick(half);
    assert.equal(state.area, to);
    update(p);
    assert.equal(calls.length, p.id);
    movement.tick(half);
    update(p);
    update(p);
    assert.equal(calls.length, p.id + 1);
    assert.deepEqual(calls.at(-1), [p.name, briefings[stops[to].path].clip]);
  }
  assert.deepEqual(
    sfx.filter((name) => name !== 'arrival'),
    ['phase', 'ride', 'boost', 'dash', 'float', 'rush']
  );
});

test('skip intermediate walkways, narrate the final rooftop and distinguish a computer visit', () => {
  const { movement, state, calls, update } = setup();
  movement.fly(1, true);
  update(pilots[0], true);
  state.bridge = {};
  update();
  assert.equal(calls.length, 0);
  movement.fly(6, true);
  update();
  update();
  movement.enterComputer();
  update();
  movement.fly(2, true);
  update();
  movement.fly(6, true);
  update();
  assert.deepEqual(
    calls.map(([, clip]) => clip),
    ['services', 'computer', 'achievements', 'services']
  );
});

test('actions use their own cues once, with the impact reserved for street contact', () => {
  const { movement, state, update, sfx } = setup();
  movement.fly(1, true);
  update();
  state.wave = 1;
  state.power = 1;
  state.powerPilot = 5;
  update();
  update();
  state.wave = state.power = 0;
  state.grounded = false;
  update();
  update();
  state.falling = { phase: 'freefall' };
  update();
  update();
  assert.deepEqual(sfx, ['arrival', 'echo', 'wave', 'jump', 'fall']);
  state.falling.phase = 'impact';
  update();
  update();
  movement.home();
  state.travelling = true;
  state.respawns++;
  update();
  update();
  assert.deepEqual(sfx.slice(5), ['impact', 'respawn', 'arrival']);
});
