import { pilots } from '../../shared/pilots.js';
import { stops } from '../../shared/paths.js';
import { briefings } from './lines.js';

const transport = {
  gate: 'phase',
  aircar: 'ride',
  boost: 'boost',
  rail: 'dash',
  levitate: 'float',
  glide: 'rush',
};

// Read motion edges from the single game clock. Passing an island in flight
// or crossing it on autopilot is not a visit.
export function travelAudio(sound, transmit, clear) {
  let lastSite,
    flight,
    power = false,
    waving = false,
    fall,
    airborne = false,
    sliding = false,
    stride = 0,
    respawns = 0;
  function leave() {
    lastSite = undefined;
    clear();
  }
  function update(state, pilot, walking) {
    if (!state.travelling) {
      if (lastSite !== undefined || flight || fall) leave();
      if (flight || fall) sound.stop('travel');
      flight = fall = undefined;
      sliding = airborne = power = waving = false;
      stride = 0;
      return;
    }
    if (state.slide > 0 && !sliding) sound.cue('skid', 0.32, 'body');
    sliding = state.slide > 0;
    if (state.flight !== flight) {
      flight = state.flight;
      if (flight) {
        leave();
        sound.cue(transport[flight.via] || 'ride', 0.34, 'travel');
      } else sound.stop('travel');
    }
    if (flight) return;
    const phase = state.falling?.phase;
    if (phase !== fall) {
      fall = phase;
      if (fall) {
        leave();
        sound.cue(phase === 'impact' ? 'impact' : 'fall', 0.4, 'travel');
      }
    }
    if (fall) return;
    if (state.respawns !== respawns) {
      respawns = state.respawns;
      sound.cue('respawn', 0.35, 'travel');
      airborne = false;
    }
    if (state.power > 0 && !power) sound.cue(pilots[state.powerPilot].sound, 0.42, 'power');
    power = state.power > 0;
    if (state.wave > 0 && !waving) sound.cue('wave');
    waving = state.wave > 0;
    const inAir = !state.grounded;
    if (inAir !== airborne) {
      airborne = inAir;
      if (!power) sound.cue(airborne ? 'jump' : 'land', 0.27, 'body');
    }
    if (airborne) return;
    const step = Math.floor(state.cycle / Math.PI);
    if (!sliding && step !== stride && state.speed > 0.8)
      sound.cue('step', state.speed > 4 ? 0.12 : 0.085, 'step', step % 2 ? 0.93 : 1.06);
    stride = step;
    if (walking || state.bridge) return;
    const site = state.cyber ? '/computer' : stops[state.area].path;
    if (site === lastSite) return;
    lastSite = site;
    if (state.cyber) sound.cue('computer', 0.28, 'travel');
    else sound.cue('arrival', 0.17);
    transmit(pilot, briefings[site]);
  }
  return { update, leave };
}
