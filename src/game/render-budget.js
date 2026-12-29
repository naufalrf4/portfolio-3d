import * as T from 'three';

// A preset sets the ceiling. Sustained load can always take the renderer lower.
const modes = ['full', 'balanced', 'lite', 'economy'];
const desktopPixels = [1650000, 1070000, 520000, 320000];
const mobilePixels = [770000, 560000, 395000, 235000];
const desktopRatio = [1.5, 1.32, 1.18, 0.92];
const mobileRatio = [1.33, 1.16, 1.1, 0.88];
const pressureMs = [20.5, 22, 24];

export function devicePreset(device, compact) {
  const cores = device.hardwareConcurrency || 6;
  const ram = device.deviceMemory || 8;
  if (cores <= 2 || ram <= 2) return 'economy';
  if (compact || cores <= 4 || ram <= 4 || device.connection?.saveData) return 'lite';
  return cores >= 16 && ram >= 8 ? 'full' : 'balanced';
}

export function createRenderBudget({
  compact = false,
  automatic = compact ? 'lite' : 'full',
} = {}) {
  let preset = 'auto',
    limit = 'auto';
  let ceiling = modes.indexOf(automatic);
  let level = ceiling,
    frameMs = 0;
  let windows = 0,
    elapsed = 0,
    accrued = 0,
    samples = 0,
    late = 0,
    slow = 0,
    fast = 0,
    recoverAfter = 0;
  function resetWindow() {
    elapsed = accrued = samples = late = 0;
  }
  function reset() {
    resetWindow();
    slow = fast = 0;
  }
  function setQuality(value) {
    preset = ['full', 'balanced', 'lite'].includes(value) ? value : 'auto';
    ceiling = modes.indexOf(preset === 'auto' ? automatic : preset);
    level = ceiling;
    frameMs = recoverAfter = 0;
    reset();
  }
  function setLimit(value) {
    limit = ['30', '60'].includes(value) ? value : 'auto';
    frameMs = 0;
    reset();
  }
  function fpsLimit() {
    return limit === '30' || (limit === 'auto' && level === 3) ? 30 : 60;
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
    // Never block a downshift after a more expensive mode was just restored.
    recoverAfter = Math.max(0, recoverAfter - interval);
    const cost = Math.min(105, Math.max(interval, cpu));
    accrued += cost;
    elapsed += interval;
    samples++;
    const capped = fpsLimit() === 30;
    if (cost > (capped ? 40 : 22)) late++;
    // At single-digit FPS, twelve frames can cost several seconds per tier.
    const stalled = level < modes.length - 1 && samples >= 6 && accrued >= 100 * samples;
    if (!stalled && (samples < 12 || accrued < 750)) return false;
    // Clamp spikes only for adaptive detail. The HUD measures actual presents.
    const load = accrued / samples;
    frameMs = elapsed / samples;
    windows++;
    // Alternating 16 / 33 ms presents can look choppy even at a 40 FPS average.
    const pressure =
      level < modes.length - 1 && load > (capped ? 38 : pressureMs[level]) && late / samples > 0.29;
    const spare = load < (capped ? 34.8 : 18.8) && late / samples < 0.075;
    slow = pressure ? slow + 1 : 0;
    fast = spare ? fast + 1 : 0;
    resetWindow();
    // Require two windows of pressure, or one under 20 FPS. Wait for sustained
    // headroom before restoring detail so a resize cannot trigger a rapid loop.
    if (pressure && (slow >= 2 || load > 50)) {
      level++;
      recoverAfter = 5200;
    } else if (!recoverAfter && fast >= 5 && level > ceiling) {
      level--;
      recoverAfter = 8100;
    } else return false;
    reset();
    return true;
  }
  return {
    size,
    sample,
    setQuality,
    setLimit,
    reset,
    get preset() {
      return preset;
    },
    get limit() {
      return limit;
    },
    get fpsLimit() {
      return fpsLimit();
    },
    get mode() {
      return modes[level];
    },
    get direct() {
      return level >= 2;
    },
    get windows() {
      return windows;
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
  const position = new T.Vector3();
  const rotation = new T.Quaternion();
  let fov;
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
    // A still camera only needs to catch the suit's idle motion. Refresh the
    // projection immediately when the player starts an orbit or zoom.
    update(now, moving, view) {
      if (!live) return;
      const still =
        view &&
        view.fov === fov &&
        position.equals(view.position) &&
        rotation.equals(view.quaternion);
      const reuse = now - refreshedAt < (moving ? 30 : still ? 48 : 0);
      plane.onBeforeRender = reuse ? skip : reflect;
      if (!reuse) {
        refreshedAt = now;
        if (view) {
          position.copy(view.position);
          rotation.copy(view.quaternion);
          fov = view.fov;
        }
      }
    },
    dispose() {
      plane.onBeforeRender = reflect;
      sampler.value = target.texture;
      tint.dispose();
    },
  };
}
