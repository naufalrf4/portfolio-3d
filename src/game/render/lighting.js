import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { asset } from '../../shared/assets.js';

const { lerp } = T.MathUtils;

export function lighting(world, hdr, compact, invalidate) {
  let reflection,
    alive = true;
  let requested = false;
  function prepare(direct) {
    if (requested || direct || !hdr || compact) return;
    requested = true;
    reflection = new HDRLoader().load(
      asset('rooftop.hdr'),
      (tex) => {
        if (!alive) return;
        tex.mapping = T.EquirectangularReflectionMapping;
        world.environment = tex;
        world.environmentIntensity = 0.32;
        invalidate();
      },
      undefined,
      () => {
        // The analytical key, rim and hemisphere lights already cover this case.
        if (!alive) return;
        reflection?.dispose();
        reflection = undefined;
      }
    );
  }
  const sky = new T.HemisphereLight(0xbbdfff, 0x894063, 0.82);
  const key = new T.DirectionalLight(0xffead1, 2.0);
  key.position.set(-3, 6, 4);
  const rim = new T.DirectionalLight(0xff493e, 2.35);
  rim.position.set(-2, 2, -4);
  const edge = new T.PointLight(0x6efff6, 6.8, 8, 2);
  const desk = new T.PointLight(0xff9452, 4, 4, 2);
  desk.position.set(-4.1, 2.5, -1.82);
  world.add(sky, key, rim, edge, desk);
  if (!compact) {
    const bedside = new T.PointLight(0xffad6a, 2.8, 3.8, 2);
    bedside.position.set(2.18, 1.7, -3.82);
    world.add(bedside);
  }
  const fill = new T.Color(),
    direct = new T.Color(),
    back = new T.Color(),
    side = new T.Color();
  const keyPosition = new T.Vector3();
  let sunIntensity = 2,
    fillIntensity = 0.82,
    initialized = false;
  return {
    prepare,
    setRole(role) {
      const index = role.id;
      const dawn = index === 5,
        forest = index === 4;
      if (dawn || forest) keyPosition.set(dawn ? -0.314 : -0.14, dawn ? 0.096 : 0.066, -1);
      else keyPosition.set(-3, 6, 4);
      keyPosition.normalize().multiplyScalar(7);
      direct.set(dawn ? 0xffb677 : forest ? 0xbde7ff : 0xffead1);
      sunIntensity = dawn ? 2.82 : forest ? 2.28 : 2;
      fill.set(dawn ? 0xffdecb : forest ? 0xc5fded : 0xbbdfff);
      fillIntensity = forest ? 0.92 : dawn ? 1.04 : 0.82;
      back.set(role.primary);
      side.set(role.secondary);
    },
    update(pulse, state, dt, reduced) {
      const blend = !initialized || reduced ? 1 : 1 - Math.exp(-dt * 10);
      initialized = true;
      key.position.lerp(keyPosition, blend);
      key.color.lerp(direct, blend);
      key.intensity = lerp(key.intensity, sunIntensity, blend);
      sky.color.lerp(fill, blend);
      sky.intensity = lerp(sky.intensity, fillIntensity, blend);
      rim.color.lerp(back, blend);
      edge.color.lerp(side, blend);
      edge.position.set(state.x + 2.35, state.y + 1.78, state.z + 0.38);
      edge.intensity = 6.3 + 1.5 * pulse;
      rim.intensity = 2.2 + 0.45 * pulse;
    },
    dispose() {
      alive = false;
      world.environment = null;
      reflection?.dispose();
    },
  };
}
