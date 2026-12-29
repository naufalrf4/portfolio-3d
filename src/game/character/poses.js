import * as T from 'three';
import { clamp, damp, slideDuration } from '../controls/movement.js';
import { toolGrips } from './outfits.js';

// Art-directed resting stances. Feet are planted targets in the character's own
// X/Z plane. The elbow and wrist targets are shoulder-relative in torso space.
const poses = [
  {
    height: 0.855,
    lean: [0.21, -0.34, 0.13],
    head: [-0.18, 0.36, -0.065],
    feet: [0.39, 0.27, -0.32, -0.28],
    left: [0.25, -0.425, 0.29],
    right: [-0.14, -0.535, -0.09],
  },
  {
    height: 0.945,
    lean: [0.04, 0.38, -0.1],
    head: [0.02, -0.45, 0.08],
    feet: [0.26, -0.13, -0.27, 0.16],
    left: [-0.27, -0.26, 0.29],
    right: [-0.17, -0.11, 0.425],
  },
  {
    height: 0.738,
    lean: [0.415, 0.48, -0.17],
    head: [-0.333, -0.38, 0.139],
    feet: [0.426, -0.178, -0.445, 0.342],
    left: [0.29, -0.35, -0.34],
    right: [-0.17, -0.27, 0.45],
  },
  {
    height: 0.929,
    lean: [-0.06, -0.48, 0.07],
    head: [0.08, 0.34, -0.04],
    feet: [0.22, 0.19, -0.29, -0.2],
    left: [0.172, 0.142, 0.395],
    right: [-0.05, -0.52, 0.21],
  },
  {
    height: 0.88,
    lean: [0.135, 0.08, -0.08],
    head: [0.16, -0.08, 0.06],
    feet: [0.34, 0.07, -0.35, 0.01],
    left: [-0.102, -0.02, 0.45],
    right: [0.12, -0.14, 0.49],
  },
  {
    height: 0.745,
    lean: [0.32, -0.47, 0.27],
    head: [-0.36, 0.38, -0.25],
    feet: [0.47, 0.31, -0.43, -0.31],
    left: [0.48, 0.128, 0.159],
    right: [-0.37, -0.22, 0.32],
  },
];

const down = new T.Vector3(0, -1, 0);
const wrist = new T.Vector3(),
  pole = new T.Vector3(),
  elbow = new T.Vector3();
const inverse = new T.Quaternion(),
  flat = new T.Quaternion();
const ease = T.MathUtils.lerp;
const impactCurve = T.MathUtils.smoothstep;
const soleRotation = new T.Euler();
const tracks = ['lean', 'head', 'feet', 'left', 'right'];
// Squint, glance toward the held tool, and mouth curvature for each portrait.
const expressions = [
  [0, -1.8, 0.05],
  [0.06, -3.1, 0.12],
  [0.21, -3.4, -0.49],
  [0.11, 3.5, 0.41],
  [0.16, 0.9, -0.28],
  [0.035, 3.1, 0.68],
];

// Solve the upper and lower limb lengths analytically and choose an elbow pole
// outside the ribcage. Neither forearm nor wrist stretches when poses change.
function arm(upper, lower, hand, side, x, y, z, curl) {
  wrist.set(x, y, z);
  const d = clamp(wrist.length(), 0.08, 0.599);
  wrist.normalize();
  const along = (0.32 * 0.32 - 0.28 * 0.28 + d * d) / (2 * d);
  pole.set(side * 0.64, -0.8, -1);
  pole.addScaledVector(wrist, -pole.dot(wrist)).normalize();
  elbow
    .copy(wrist)
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(0.32 * 0.32 - along * along));
  upper.quaternion.setFromUnitVectors(down, pole.copy(elbow).normalize());
  flat.setFromUnitVectors(down, wrist.multiplyScalar(d).sub(elbow).normalize());
  lower.quaternion.copy(upper.quaternion).invert().multiply(flat);
  hand.rotation.set(-0.15 + curl, side * (0.1 - curl * 0.65), side * (0.08 + curl * 0.5));
}

function leg(upper, lower, foot, side, height, x, y, z, angle) {
  const dx = x - upper.position.x,
    dy = height - y;
  const bend = 2 * Math.acos(clamp(Math.hypot(dx, dy, z) / 0.88, 0.05, 1));
  upper.rotation.set(Math.atan2(-z, Math.hypot(dx, dy)) - bend * 0.5, 0, Math.atan2(dx, dy), 'ZXY');
  lower.rotation.set(bend, 0, 0);
  inverse.copy(upper.quaternion).multiply(lower.quaternion).invert();
  flat.setFromEuler(soleRotation.set(angle, side * 0.105, 0));
  foot.quaternion.multiplyQuaternions(inverse, flat);
}

function blink(moment, start) {
  return (
    impactCurve(moment, start, start + 0.075) - impactCurve(moment, start + 0.103, start + 0.218)
  );
}

function snapshot(source) {
  const pose = { height: source.height };
  for (const key of tracks) pose[key] = source[key].slice();
  return pose;
}

// Look first, then turn the ribcage and follow with the wrists. Capture the
// current in-between on interruption so another input never snaps the rig.
function transfer(pose, from, to, age) {
  const core = impactCurve(age, 0.055, 0.39);
  const eyes = impactCurve(age, 0, 0.245);
  const arms = impactCurve(age, 0.09, 0.49);
  const follow = arms + Math.sin(arms * Math.PI) * arms * 0.46;
  pose.height = ease(from.height, to.height, core);
  for (const key of tracks) {
    for (let i = 0; i < pose[key].length; i++) {
      const k =
        key === 'feet'
          ? impactCurve(age, i < 2 ? 0.042 : 0.266, i < 2 ? 0.266 : 0.493)
          : key === 'head'
            ? eyes
            : key === 'lean'
              ? core
              : follow;
      pose[key][i] = ease(from[key][i], to[key][i], k);
    }
  }
}

// Each transport has a separate contact pose. Hands are shoulder-relative,
// ankles are absolute local goals. The car and rail keep soles on the carrier.
const rides = [
  null,
  {
    height: 0.69,
    lean: [0.058, 0, 0],
    left: [-0.08, -0.21, 0.454],
    right: [0.08, -0.21, 0.454],
    feet: [
      [0.184, 0.15, 0.318, 0.021],
      [-0.184, 0.15, 0.318, 0.021],
    ],
  },
  {
    height: 0.87,
    lean: [0.48, -0.19, 0.08],
    left: [0.061, 0.425, 0.342],
    right: [-0.228, -0.37, -0.244],
    feet: [
      [0.18, 0.415, 0.204, 0.16],
      [-0.145, 0.256, -0.31, 0.59],
    ],
  },
  {
    height: 0.887,
    lean: [0.09, -0.22, -0.046],
    left: [0.023, 0.422, 0.282],
    right: [-0.31, -0.115, 0.246],
    feet: [
      [0.212, 0.12, 0.235, 0],
      [-0.205, 0.12, -0.222, 0],
    ],
  },
  {
    height: 0.938,
    lean: [-0.079, 0.088, 0.041],
    left: [0.48, -0.22, 0.18],
    right: [-0.48, -0.22, 0.18],
    feet: [
      [-0.035, 0.516, 0.116, 0.08],
      [-0.158, 0.302, -0.195, 0.33],
    ],
  },
  {
    height: 0.809,
    lean: [0.887, 0.107, -0.214],
    left: [0.547, 0.113, -0.117],
    right: [-0.535, 0.077, -0.227],
    feet: [
      [0.193, 0.34, -0.148, 0.48],
      [-0.198, 0.289, -0.453, 0.71],
    ],
  },
];

// At the top of a jump the six pilots read as a split stride, a racing tuck,
// a boot thrust, a bank, a suspended step and a wing spread respectively.
// All six return to the same bracing motion before their feet touch down.
const jumps = [
  {
    lean: [0.36, -0.26, -0.16],
    left: [0.38, -0.17, -0.35],
    right: [-0.16, 0.39, 0.32],
    feet: [
      [0.19, 0.55, 0.44, 0.11],
      [-0.16, 0.35, -0.54, 0.85],
    ],
  },
  {
    lean: [0.78, 0.31, -0.04],
    left: [0.14, -0.04, 0.51],
    right: [-0.18, -0.26, -0.43],
    feet: [
      [0.14, 0.38, -0.47, 0.77],
      [-0.18, 0.61, 0.23, 0.15],
    ],
  },
  {
    lean: [0.23, -0.38, 0.08],
    left: [0.09, 0.45, 0.21],
    right: [-0.22, -0.39, -0.24],
    feet: [
      [0.16, 0.19, -0.09, 0.26],
      [-0.16, 0.21, -0.09, 0.26],
    ],
  },
  {
    lean: [0.53, 0.55, 0.38],
    left: [0.45, 0.17, -0.14],
    right: [-0.38, -0.19, 0.32],
    feet: [
      [0.23, 0.48, 0.3, 0.26],
      [-0.31, 0.41, -0.23, 0.44],
    ],
  },
  {
    lean: [-0.08, 0.13, 0.07],
    left: [0.42, 0.18, 0.23],
    right: [-0.47, -0.14, 0.22],
    feet: [
      [0.15, 0.46, 0.13, 0.26],
      [-0.18, 0.18, -0.27, 0.56],
    ],
  },
  {
    lean: [0.68, -0.11, -0.24],
    left: [0.53, 0.12, -0.14],
    right: [-0.52, 0.05, -0.2],
    feet: [
      [0.19, 0.36, -0.29, 0.47],
      [-0.18, 0.46, -0.48, 0.8],
    ],
  },
];

// Scanner, sprint, rocket jump, rail dash, lift and afterimage.
const actions = [
  { lean: [0.09, 0.24, -0.1], left: [-0.147, 0.268, 0.32], right: [-0.284, -0.27, 0.21] },
  { lean: [0.46, -0.18, -0.145], left: [0.179, -0.305, -0.37], right: [-0.16, 0.011, 0.509] },
  { lean: [0.31, -0.37, 0.122], left: [0.05, 0.497, 0.18], right: [-0.193, -0.384, -0.217] },
  { lean: [0.524, 0.49, 0.275], left: [-0.31, -0.151, 0.315], right: [-0.273, -0.042, -0.362] },
  { lean: [-0.096, 0.038, 0.054], left: [0.429, 0.26, 0.173], right: [-0.429, 0.26, 0.173] },
  { lean: [0.252, -0.56, 0.21], left: [0.47, 0.245, 0.081], right: [-0.451, 0.063, -0.249] },
];

function gesture(strength) {
  return impactCurve(strength, 0, 0.23) * (1 - impactCurve(strength, 0.8, 1));
}

// The pilot keeps balance in the air. Joint impulses are applied once, on
// contact with the street, from the same braced pose even after a slow frame.
function createDescent(actor, limbs) {
  const { bones } = actor;
  const hinges = [];
  const target = new T.Quaternion(),
    rotation = new T.Euler();
  const attach = (bone, base, axis, low, high, kick, drag, phase) => {
    hinges.push({
      bone,
      base,
      axis,
      low,
      high,
      kick,
      drag,
      phase,
      origin: new T.Quaternion(),
      angle: 0,
      velocity: 0,
    });
  };
  attach(bones.torso, [0.12, 0, 0], 'x', -0.28, 0.37, 1.9, 4.8, 0);
  attach(bones.head, [-0.028, 0, 0], 'x', -0.4, 0.51, -3.2, 3.8, 0.46);
  for (const { arm, forearm, hand, thigh, shin, foot, side } of limbs) {
    attach(arm, [-0.18, 0, side * 0.79], 'x', -1.48, 1.62, side * 5.7, 1.93, side * 0.95);
    attach(forearm, [-0.74, 0, side * 0.12], 'x', -1.03, 0.66, -side * 4.81, 2.74, side * 0.53);
    attach(hand, [-0.12, 0, 0], 'z', -0.5, 0.5, side * 2.9, 3.14, side * 0.13);
    attach(thigh, [-0.44, 0, side * 0.204], 'x', -0.96, 0.81, -side * 3.7, 2.28, -side * 0.79);
    attach(shin, [0.83, 0, 0], 'x', -0.73, 1.13, side * 4.3, 2.67, side * 1.3);
    attach(foot, [0.22, side * 0.11, 0], 'x', -0.48, 0.41, side * 2.77, 3.67, side * 0.4);
  }
  const initialHip = new T.Vector3();
  let current = null,
    last = 0,
    struck = false;
  function freefall(fall, reduced) {
    const t = Math.min(fall.airTime, fall.elapsed);
    const drop = impactCurve(t, 0, 0.215);
    const brace = impactCurve(t, fall.airTime - 0.202, fall.airTime - 0.015);
    const wind = reduced ? 0 : Math.sin(t * 6.1) * 0.08;
    const reach = reduced ? 0.3 : 1 - 0.31 * brace;
    const height = 0.913 - 0.082 * brace;
    bones.hips.rotation.set(0, 0, 0);
    bones.hips.position.set(0, height, 0);
    bones.torso.rotation.set(
      0.09 + 0.14 * brace,
      0,
      reduced ? 0 : fall.steer * -0.24 + wind * 0.62
    );
    bones.head.rotation.set(0.16 + 0.09 * brace, reduced ? 0 : fall.steer * 0.48, -wind * 0.4);
    for (const side of limbs) {
      const s = side.side;
      arm(
        side.arm,
        side.forearm,
        side.hand,
        s,
        s * (0.09 + 0.42 * reach),
        -0.34 + 0.51 * reach + s * wind,
        0.095 + 0.18 * brace,
        0
      );
      const tuck = (1 - brace) * (reduced ? 0.03 : 0.094 + s * 0.051 + wind * 0.31);
      leg(
        side.thigh,
        side.shin,
        side.foot,
        s,
        height,
        s * (0.173 + 0.044 * (1 - brace)),
        0.12 + tuck,
        s * (0.089 + 0.086 * (1 - brace)),
        tuck * 0.94
      );
    }
    if (drop < 1) {
      bones.hips.position.lerp(initialHip, 1 - drop);
      for (const joint of hinges) joint.bone.quaternion.slerp(joint.origin, 1 - drop);
    }
  }
  return function descend(fall, reduced) {
    if (current !== fall) {
      current = fall;
      last = 0;
      struck = false;
      initialHip.copy(bones.hips.position);
      for (const joint of hinges) joint.origin.copy(joint.bone.quaternion);
    }
    if (fall.phase === 'freefall' || reduced) {
      freefall(fall, reduced);
      if (fall.phase === 'impact') actor.settle?.(fall.floorY);
      return;
    }
    if (!struck) {
      freefall(fall, false);
      struck = true;
      for (const joint of hinges) {
        joint.origin.copy(joint.bone.quaternion);
        joint.angle = 0;
        joint.velocity = joint.kick * fall.spin * fall.force;
      }
    }
    const t = fall.impactTime;
    while (last < t - 1e-8) {
      const dt = Math.min(1 / 120, t - last);
      for (const joint of hinges) {
        const recoil = 9 * fall.force * Math.sin(last * 10 + joint.phase) * Math.exp(-last * 5);
        joint.velocity += (recoil - 58 * joint.angle - 3 * joint.drag * joint.velocity) * dt;
        const angle = joint.angle + joint.velocity * dt;
        joint.angle = clamp(angle, joint.low, joint.high);
        if (joint.angle !== angle) joint.velocity *= -0.17;
      }
      last += dt;
    }
    // Knees yield before the pelvis rolls backwards. The forearms and head
    // trail the torso and rebound against joint limits, then settle by gravity.
    const collapse = impactCurve(t, 0.025, 0.38);
    const fold = impactCurve(t, 0, 0.091) * (1 - impactCurve(t, 0.12, 0.353));
    const rebound = Math.max(0, t - 0.34);
    const bounce = Math.sin(rebound * 21) * Math.exp(-rebound * 10) * fall.force;
    bones.hips.rotation.set(
      -1.61 * collapse - 0.124 * bounce,
      fall.spin * 0.219 * collapse,
      fall.spin * (0.121 * collapse + 0.17 * bounce),
      'YXZ'
    );
    bones.hips.position.set(0, 0.831, 0);
    for (const joint of hinges) {
      const name = joint.bone.name;
      const delay = name === 'head' ? 0.07 : name.endsWith('Hand') ? 0.046 : 0;
      const blend = impactCurve(t, delay, 0.119 + delay);
      rotation.set(...joint.base);
      rotation[joint.axis] += joint.angle;
      if (name.endsWith('Thigh')) rotation.x -= 0.68 * fold;
      if (name.endsWith('Shin')) rotation.x += 0.96 * fold;
      if (name === 'torso') rotation.x += 0.44 * fold;
      const release = impactCurve(t, 0.22, 0.71);
      if (name.endsWith('Arm')) rotation.x += 0.295 * release;
      if (name.endsWith('Forearm')) rotation.x += 0.424 * release;
      joint.bone.quaternion.copy(joint.origin).slerp(target.setFromEuler(rotation), blend);
    }
    actor.settle?.(fall.floorY, 0.06 * Math.max(0, bounce));
  };
}

export function createAnimator(actor) {
  const b = actor.bones;
  const pose = snapshot(poses[0]),
    from = snapshot(poses[0]);
  const limbs = [-1, 1].map((side) => {
    const left = side > 0,
      name = left ? 'left' : 'right';
    const foot = b[name + 'Foot'];
    const goal = (foot.userData.goal = { x: 0, y: 0.12, z: 0, angle: 0 });
    return {
      side,
      left,
      name,
      index: left ? 0 : 2,
      goal,
      foot,
      arm: b[name + 'Arm'],
      forearm: b[name + 'Forearm'],
      hand: b[name + 'Hand'],
      thigh: b[name + 'Thigh'],
      shin: b[name + 'Shin'],
    };
  });
  const descend = createDescent(actor, limbs);
  let selected = 0,
    age = 1,
    running = 0,
    pace = 0,
    kneel = 0,
    lead = 1,
    roaming = 0,
    airborne = 0,
    step = 0,
    lastCycle = 0;
  let lastImpact = 0,
    verticalSpeed = 0,
    impactWeight = 1,
    recovery = 1;
  return function animate(state, role, dt, time, pulse, reduced, entrance) {
    const { flight, falling, landing, grounded, travelling = false, vy = 0 } = state;
    actor.root.position.set(state.x, state.y + entrance, state.z);
    actor.root.rotation.y = state.heading;
    if (falling) {
      actor.root.position.y = state.y;
      descend(falling, reduced);
      const contact = falling.phase === 'impact';
      actor.expression?.set(contact ? 0.82 : 0.08, 0, contact ? 0 : 2.8, contact ? -0.83 : -0.31);
      if (contact || reduced) actor.wind?.set(0, 0, 0, 0);
      else
        actor.wind?.set(
          -0.041 * falling.spin,
          0.164,
          -0.094,
          0.09 * Math.sin(falling.elapsed * 11)
        );
      running = airborne = kneel = pace = 0;
      lastImpact = verticalSpeed = 0;
      recovery = 1;
      return;
    }
    b.hips.rotation.set(0, 0, 0);
    const ride = flight && flight.via !== 'gate' ? rides[flight.pilot] : null;
    const riding = ride ? gesture(flight.t) : 0;
    const action = actions[state.powerPilot ?? role];
    const cast = flight || falling ? 0 : gesture(state.power ?? 0);
    const greet = flight || falling ? 0 : gesture(state.wave ?? 0);
    const salute = toolGrips[role]?.side === 1 ? -1 : 1;
    const wave = reduced ? 0 : Math.sin((1 - (state.wave ?? 0)) * Math.PI * 5.5);
    if (role !== selected) {
      from.height = pose.height;
      for (const key of tracks)
        for (let i = 0; i < pose[key].length; i++) from[key][i] = pose[key][i];
      selected = role;
      age = 0;
    }
    const target = poses[role];
    age = reduced ? 1 : Math.min(1, age + dt);
    transfer(pose, from, target, age);
    const idleClock = reduced ? 0 : time;
    const effect = reduced ? 0 : pulse;
    const motion = clamp(state.speed / 1.1, 0, 1);
    const speed = clamp(state.speed / 6.45, 0, 1);
    pace = reduced ? speed : damp(pace, speed, 10, dt);
    const drive = speed - pace;
    const sprint = impactCurve(pace, 0.57, 1);
    running = reduced ? motion : damp(running, motion, motion > running ? 14 : 16, dt);
    roaming = reduced ? +travelling : damp(roaming, +travelling, 10, dt);
    const jumping = !grounded && !flight && !falling;
    airborne = reduced ? +jumping : damp(airborne, +jumping, 22, dt);

    // The movement controller reports 2.28 radians per metre. Integrate actual
    // travel into steps so the loaded foot moves back at the ground speed.
    if (state.cycle < lastCycle) step = 0;
    // Faster runs lengthen the stride and add a short flight phase instead
    // of speeding up the walk cycle beyond a plausible footfall cadence.
    const contact = 1 - 0.18 * sprint;
    const length = 0.645 + 0.467 * pace + 0.31 * sprint;
    step = (step + Math.max(0, state.cycle - lastCycle) / (2.28 * length)) % 2;
    lastCycle = state.cycle;
    const stride = Math.cos(step * Math.PI);
    const weight = Math.sin(step * Math.PI);
    if (state.slide > 0) {
      if (!kneel) lead = stride < 0 ? -1 : 1;
      kneel = Math.min(1, (slideDuration - state.slide) / 0.16, state.slide / 0.2);
    } else {
      kneel = !travelling || flight ? 0 : Math.max(0, kneel - dt / 0.13);
    }
    const skid = impactCurve(kneel, 0, 1);
    const still = (1 - running) * (1 - airborne);
    const breath = Math.sin(idleClock * 2.39) * still;
    const sway = Math.sin(idleClock * 1.41) * still;
    const beat = idleClock % 6.3;
    const glance = (impactCurve(beat, 2.21, 2.55) - impactCurve(beat, 3.15, 3.66)) * still;
    const gather = reduced ? 0 : Math.sin(Math.PI * clamp(age / 0.2, 0, 1));
    const release = reduced ? 0 : Math.sin(Math.PI * clamp((age - 0.21) / 0.35, 0, 1));
    const turn = (target.lean[1] - from.lean[1]) * gather;

    // A short drop absorbs the impact. The spine trails the knees and settles
    // through the rest pose instead of reversing direction at full speed.
    if (landing > lastImpact && !reduced) {
      recovery = (1 - landing) / 4.5;
      impactWeight = verticalSpeed < 0 ? clamp(-verticalSpeed / 7, 0.55, 1.2) : 1;
    } else recovery += dt;
    verticalSpeed = vy;
    lastImpact = landing;
    const compression =
      reduced || !grounded
        ? 0
        : impactWeight * (impactCurve(recovery, 0, 0.083) - impactCurve(recovery, 0.083, 0.306));
    const settle =
      reduced || !grounded
        ? 0
        : impactCurve(recovery, 0.18, 0.287) - impactCurve(recovery, 0.287, 0.47);
    // Both feet stay loaded through portal travel. Wind up, close the
    // silhouette at the cut, then open the arms before the landing recoil.
    const transit = reduced || ride ? 0 : (flight?.t ?? 0);
    const charge = impactCurve(transit, 0, 0.33) - impactCurve(transit, 0.39, 0.65);
    const burst = impactCurve(transit, 0.45, 0.71) - impactCurve(transit, 0.71, 1);
    const crouch =
      0.18 * compression -
      0.031 * settle +
      0.077 * gather +
      0.047 * effect -
      0.028 * release +
      0.244 * charge +
      0.061 * burst;
    const travel = state.leap?.t ?? clamp((7.15 - vy) / 14.3, 0, 1);
    const launch = 1 - impactCurve(travel, 0.015, 0.32);
    const reach = impactCurve(travel, 0.48, 0.92);
    const peak = Math.sin(travel * Math.PI);
    const jump = jumps[state.leap?.pilot ?? role];
    const flair = jumping ? peak * peak * (reduced ? 0.36 : state.leap ? 1 : 0.59) : 0;

    const hipShift = ease(
      0.018 * sway + 0.022 * running * weight - 0.024 * turn,
      -lead * 0.045,
      skid
    );
    const rest = ease(pose.height, 0.94, roaming) + breath * 0.008;
    const support = ease(
      0.916 - 0.071 * pace - (0.048 + 0.02 * pace) * stride * stride,
      0.844 + 0.044 * Math.cos((step + 0.09) * 2 * Math.PI),
      sprint
    );
    let height =
      ease(ease(rest, support, running), 0.862 - 0.084 * launch + 0.047 * reach, airborne) - crouch;
    if (ride) height = ease(height, ride.height, riding);
    if (state.powerPilot === 3) height -= cast * 0.115;
    height = ease(height, 0.535, skid);
    const lean = pose.lean,
      head = pose.head;
    const torsoX = ease(
      ease(lean[0], 0.057, roaming) + 0.015 * breath,
      0.153 + 0.212 * pace + 0.29 * drive,
      running
    );
    b.torso.rotation.set(
      ease(torsoX, 0.285 + 0.2 * launch + 0.13 * peak, airborne) + 1.14 * crouch,
      ease(ease(lean[1] * (1 - roaming), 0.235 * stride, running), -0.18 * peak, airborne) -
        0.23 * turn +
        0.14 * effect -
        0.46 * charge +
        0.16 * burst,
      ease(ease(lean[2] * (1 - roaming), -0.058 * weight, running), -0.16 * peak, airborne) +
        sway * 0.017,
      'YXZ'
    );
    b.head.rotation.set(
      ease(
        ease(head[0], -0.043, roaming) - 0.014 * breath + 0.07 * glance,
        -0.15 - 0.19 * pace,
        running
      ) *
        (1 - airborne) -
        airborne * (0.19 + 0.14 * launch) -
        crouch * 0.66,
      ease(head[1] * (1 - roaming), -0.153 * stride, running) * (1 - airborne) +
        0.15 * turn +
        (role === 3 || role === 5 ? 0.16 : -0.15) * glance +
        sway * 0.021,
      head[2] * (1 - roaming) * still - 0.071 * charge + 0.017 * breath
    );

    if (flair) {
      b.torso.rotation.set(
        ease(b.torso.rotation.x, jump.lean[0], flair),
        ease(b.torso.rotation.y, jump.lean[1], flair),
        ease(b.torso.rotation.z, jump.lean[2], flair),
        'YXZ'
      );
      b.head.rotation.x = ease(b.head.rotation.x, -0.65 * jump.lean[0], flair);
      b.head.rotation.y = ease(b.head.rotation.y, -0.6 * jump.lean[1], flair);
      b.head.rotation.z = ease(b.head.rotation.z, -0.45 * jump.lean[2], flair);
    }
    if (ride) {
      const bank = reduced
        ? 0
        : Math.sin(2 * Math.PI * flight.t) * (flight.pilot === 5 ? 0.244 : 0.047);
      b.torso.rotation.set(
        ease(b.torso.rotation.x, ride.lean[0], riding),
        ease(b.torso.rotation.y, ride.lean[1], riding),
        ease(b.torso.rotation.z, ride.lean[2] + bank, riding),
        'YXZ'
      );
      b.head.rotation.set(
        ease(b.head.rotation.x, -0.7 * ride.lean[0], riding),
        ease(b.head.rotation.y, -0.61 * ride.lean[1], riding),
        ease(b.head.rotation.z, -0.45 * bank, riding)
      );
    }
    if (cast) {
      b.torso.rotation.set(
        ease(b.torso.rotation.x, action.lean[0], cast),
        ease(b.torso.rotation.y, action.lean[1], cast),
        ease(b.torso.rotation.z, action.lean[2], cast),
        'YXZ'
      );
      b.head.rotation.x = ease(b.head.rotation.x, -0.64 * action.lean[0], cast);
      b.head.rotation.y = ease(
        b.head.rotation.y,
        state.powerPilot === 0 ? 0.42 * Math.cos(state.power * Math.PI) : -0.45 * action.lean[1],
        cast
      );
    }
    if (skid) {
      b.torso.rotation.set(
        ease(b.torso.rotation.x, -0.21, skid),
        ease(b.torso.rotation.y, lead * 0.36, skid),
        ease(b.torso.rotation.z, lead * 0.19, skid),
        'YXZ'
      );
      b.head.rotation.set(
        ease(b.head.rotation.x, 0.16, skid),
        ease(b.head.rotation.y, -lead * 0.35, skid),
        ease(b.head.rotation.z, -lead * 0.12, skid)
      );
    }
    b.head.rotation.z -= salute * 0.116 * greet;
    b.head.rotation.y += salute * 0.105 * greet;
    if (actor.expression) {
      const [squint, direction, smile] = expressions[role];
      const moment = (idleClock + role * 0.57) % 7.25;
      const lids = reduced
        ? 0
        : Math.max(blink(moment, 1.79), blink(moment, 5.27), 0.83 * charge, 0.35 * compression);
      const look = glance + 0.23 * effect;
      actor.expression.set(
        Math.max(lids, squint * (1 - 0.63 * roaming) + 0.075 * pace),
        direction * (look + 0.23 * still),
        (role === 3 ? -1.2 : 2.4) * look - 1.75 * airborne,
        smile + breath * 0.1 - 0.51 * charge - 0.32 * airborne + 0.45 * greet
      );
    }
    // A standing jump drives one arm up and then spreads both for landing.
    for (const limb of limbs) {
      const { side, left, name } = limb;
      const goal = pose[name],
        swing = stride * side;
      let x = ease(ease(goal[0], side * 0.091, roaming), side * (0.05 + 0.117 * swing), running);
      let y = ease(
        ease(goal[1], -0.546, roaming) + breath * 0.01,
        -0.282 + 0.225 * swing * swing - (0.135 + 0.105 * sprint) * swing,
        running
      );
      let z = ease(ease(goal[2], 0.07, roaming), 0.11 - (0.23 + 0.068 * pace) * swing, running);
      x = ease(x, side * (left ? 0.332 + 0.114 * peak : 0.091 + 0.32 * reach), airborne);
      y = ease(y, left ? -0.264 + 0.201 * peak - 0.16 * launch : 0.455 - 0.66 * reach, airborne);
      z = ease(z, left ? -0.326 + 0.49 * reach : 0.243 + 0.117 * peak, airborne);
      x = ease(x, left ? -0.342 : -0.074, charge);
      y = ease(y, left ? -0.253 : -0.349, charge);
      z = ease(z, left ? 0.317 : 0.315, charge);
      x = ease(x, side * 0.39, burst);
      y = ease(y, left ? 0.092 : -0.148, burst);
      z = ease(z, left ? 0.26 : -0.294, burst);
      if (flair) {
        x = ease(x, jump[name][0], flair);
        y = ease(y, jump[name][1], flair);
        z = ease(z, jump[name][2], flair);
      }
      if (ride) {
        x = ease(x, ride[name][0], riding);
        y = ease(y, ride[name][1], riding);
        z = ease(z, ride[name][2], riding);
      }
      if (cast) {
        x = ease(x, action[name][0], cast);
        y = ease(y, action[name][1], cast);
        z = ease(z, action[name][2], cast);
      }
      if (side === salute && greet) {
        x = ease(x, side * (0.213 + 0.083 * wave), greet);
        y = ease(y, 0.251 - 0.022 * wave, greet);
        z = ease(z, 0.242, greet);
      }
      if (skid) {
        const forward = side === lead;
        x = ease(x, side * (forward ? -0.184 : 0.186), skid);
        y = ease(y, forward ? -0.19 : -0.51, skid);
        z = ease(z, forward ? 0.442 : -0.213, skid);
      }
      const drag = 0.127 * compression - 0.04 * release;
      arm(
        limb.arm,
        limb.forearm,
        limb.hand,
        side,
        x + side * (0.076 * effect + 0.029 * gather + drag),
        y - 0.061 * gather + 0.036 * release + 0.04 * breath * glance,
        z - 0.043 * gather + 0.096 * compression,
        -0.117 * running * swing + 0.131 * airborne * peak + 0.075 * effect
      );
      if (side === salute && greet) limb.hand.rotation.z += side * greet * (0.061 + 0.32 * wave);
      const grip = toolGrips[role];
      if (grip?.side === side)
        limb.forearm.rotateY(grip.twist * (1 - roaming) * impactCurve(age, 0.08, 0.44));
    }

    // Toe clearance and the ankle's arc share the same lift. At each role
    // change one foot steps first, keeping the other at floor level.
    const tuck = jumping ? impactCurve(state.y, 0, 0.48) : 0;
    for (const { left, side, index, goal } of limbs) {
      const phase = (step + (left ? 0 : 1)) % 2;
      const swing = Math.max(0, (phase - contact) / (2 - contact));
      const arc = Math.sin(swing * Math.PI);
      const stance =
        phase < contact
          ? contact / 2 - phase
          : contact * (impactCurve(swing, 0, 1) - 0.5) -
            ((2 - contact) * Math.sin(swing * 2 * Math.PI)) / (2 * Math.PI);
      const change = impactCurve(age, left ? 0.042 : 0.266, left ? 0.266 : 0.493);
      const delta = Math.hypot(
        target.feet[index] - from.feet[index],
        target.feet[index + 1] - from.feet[index + 1]
      );
      const stepUp =
        Math.sin(change * Math.PI) * Math.min(0.099, 0.34 * delta) * still * (1 - roaming);
      let x = ease(ease(pose.feet[index], 0.194 * side, roaming), side * 0.126, running);
      let z = ease(ease(pose.feet[index + 1], 0.067 * side, roaming), length * stance, running);
      let angle = running * arc * (0.46 + 0.38 * sprint + 0.25 * Math.cos(Math.PI * swing));
      let y = 0.12 + stepUp + running * (0.122 + 0.12 * pace) * arc * arc + 0.226 * Math.sin(angle);
      x = ease(x, side * (0.175 + 0.117 * reach), tuck);
      y = ease(y, left ? 0.165 + 0.401 * peak : 0.155 + 0.269 * peak, tuck);
      z = ease(z, left ? 0.23 + 0.186 * peak - 0.32 * launch : -0.251 - 0.32 * peak, tuck);
      angle = ease(angle, left ? 0.13 * launch : 0.18 + 0.743 * peak, tuck);
      if (flair) {
        const foot = jump.feet[left ? 0 : 1],
          shift = flair * tuck;
        x = ease(x, foot[0], shift);
        y = ease(y, foot[1], shift);
        z = ease(z, foot[2], shift);
        angle = ease(angle, foot[3], shift);
      }
      if (ride) {
        const foot = ride.feet[left ? 0 : 1];
        x = ease(x, foot[0], riding);
        y = ease(y, foot[1], riding);
        z = ease(z, foot[2], riding);
        angle = ease(angle, foot[3], riding);
      }
      if (skid) {
        // The forward foot stays flat. The trailing boot rolls onto the toe
        // so the knee pad can touch the deck without clipping the sole.
        const forward = side === lead;
        x = ease(x, side * (forward ? 0.212 : 0.184), skid);
        z = ease(z, forward ? 0.66 : -0.34, skid);
        angle = ease(angle, forward ? 0 : 1.1, skid);
        y = Math.max(
          ease(y, forward ? 0.12 : 0.258, skid),
          0.12 * Math.cos(angle) + 0.226 * Math.sin(angle)
        );
      }
      goal.x = x - hipShift;
      goal.y = y;
      goal.z = z;
      goal.angle = angle;
      const span = 0.88 ** 2 - (goal.x - side * 0.122) ** 2 - z * z;
      height = Math.min(height, y + Math.sqrt(Math.max(0.01, span)));
    }
    b.hips.position.set(hipShift, height, 0);
    for (const { thigh, shin, foot, side, goal } of limbs)
      leg(thigh, shin, foot, side, height, goal.x, goal.y, goal.z, goal.angle);
    if (actor.wind) {
      const rush = reduced
        ? 0
        : 0.12 * running + 0.16 * burst + 0.075 * effect + 0.19 * riding + 0.074 * cast;
      actor.wind.set(
        0.017 * sway - 0.21 * rush,
        0.028 * Math.sin(idleClock * 3.29) + rush * 0.45,
        -rush,
        0.067 * Math.sin(idleClock * 4.9) + rush * Math.sin(idleClock * 14) * 0.66
      );
    }
  };
}
