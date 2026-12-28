import * as T from 'three';

// The Light button is an upper bound. The clock belongs to world.js; this
// controller samples only consecutive frames during active playback.
const modes = ['full', 'balanced', 'lite', 'economy'];
const desktopPixels = [1650000, 1070000, 520000, 320000];
const mobilePixels = [770000, 560000, 395000, 235000];
const desktopRatio = [1.5, 1.32, 1.18, 0.92];
const mobileRatio = [1.33, 1.16, 1.1, 0.88];

export function createRenderBudget({ compact = false } = {}) {
  let light = compact;
  let level = light ? 2 : 0,
    frameMs = 0;
  let accrued = 0,
    samples = 0,
    late = 0,
    slow = 0,
    fast = 0,
    cooldown = 0;
  function resetWindow() {
    accrued = samples = late = 0;
  }
  function reset() {
    resetWindow();
    slow = fast = 0;
  }
  function setLight(value) {
    light = !!value;
    level = light ? Math.max(2, level) : 0;
    frameMs = 0;
    cooldown = 900;
    reset();
  }
  function size(w, h, dpr) {
    const cap = (compact ? mobileRatio : desktopRatio)[level];
    const budget = (compact ? mobilePixels : desktopPixels)[level];
    const ratio = Math.min(
      Number.isFinite(dpr) && dpr > 0 ? dpr : 1,
      cap,
      Math.sqrt(budget / (w * h))
    );
    return {
      width: Math.max(1, Math.floor(w * ratio)),
      height: Math.max(1, Math.floor(h * ratio)),
      ratio,
    };
  }
  function sample(interval, cpu) {
    if (!Number.isFinite(interval) || !Number.isFinite(cpu) || interval <= 0 || cpu < 0)
      return false;
    // A resumed tab and the first program compile are not sustained demand.
    if (interval > 1250 || cpu > 1250) {
      reset();
      return false;
    }
    if (cooldown > 0) {
      cooldown -= interval;
      return false;
    }
    const cost = Math.min(105, Math.max(interval, cpu));
    accrued += cost;
    samples++;
    if (cost > 25) late++;
    if (samples < 12 || accrued < 750) return false;
    frameMs = accrued / samples;
    const pressure = frameMs > [23, 26, 34, 45][level] && late / samples > 0.29;
    const spare = frameMs < 18.8 && late / samples < 0.075;
    slow = pressure ? slow + 1 : 0;
    fast = spare ? fast + 1 : 0;
    resetWindow();
    // Two slow windows lower one rung. Recovery takes five healthy windows,
    // followed by another hold, avoiding repeated framebuffer reallocations.
    if (slow >= 2 && level < modes.length - 1) {
      level++;
      cooldown = 1550;
    } else if (fast >= 5 && level > (light ? 2 : 0)) {
      level--;
      cooldown = 4300;
    } else return false;
    reset();
    return true;
  }
  return {
    size,
    sample,
    setLight,
    reset,
    get light() {
      return light;
    },
    get mode() {
      return modes[level];
    },
    get direct() {
      return level >= 2;
    },
    get frameMs() {
      return frameMs;
    },
  };
}

// The wet tile shader keeps its baked lighting and roughness even when a
// mirror would require rendering the entire city a second time.
export function budgetMirror(plane, compact) {
  const reflect = plane.onBeforeRender;
  const target = plane.getRenderTarget();
  const sampler = plane.material.uniforms.tDiffuse;
  const tint = new T.DataTexture(new Uint8Array([11, 10, 24, 255]), 1, 1);
  tint.needsUpdate = true;
  const skip = () => {};
  let live = false;
  let refreshedAt = -Infinity;
  return {
    setMode(mode) {
      live = !compact && mode === 'full';
      refreshedAt = -Infinity;
      plane.onBeforeRender = live ? reflect : skip;
      sampler.value = live ? target.texture : tint;
      target.setSize(live ? 512 : 1, live ? 512 : 1);
    },
    // Reuse only a recent reflection during movement. Keep the projection and
    // its texture paired, and refresh on every slow frame or stationary orbit.
    update(now, moving) {
      if (!live) return;
      const reuse = moving && now - refreshedAt < 30;
      plane.onBeforeRender = reuse ? skip : reflect;
      if (!reuse) refreshedAt = now;
    },
    dispose() {
      plane.onBeforeRender = reflect;
      sampler.value = target.texture;
      tint.dispose();
    },
  };
}
