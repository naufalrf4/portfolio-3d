import { createRenderBudget, devicePreset } from '../game/render-budget.js';

const storageKey = 'nau:graphics:v1';
const labels = { full: 'High', balanced: 'Balanced', lite: 'Saver', economy: 'Low power' };
export function graphics(compact, signal, resize) {
  const panel = document.getElementById('graphics');
  const meter = document.getElementById('fps');
  const output = panel.querySelector('output');
  const counter = panel.querySelector('input[type=checkbox]');
  const budget = createRenderBudget({ compact, automatic: devicePreset(navigator, compact) });
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {}
  budget.setQuality(saved?.quality);
  budget.setLimit(saved?.limit);
  counter.checked = saved?.counter === true;
  meter.hidden = !counter.checked;
  for (const input of panel.querySelectorAll('input[type=radio]')) {
    input.checked = input.value === (input.name === 'quality' ? budget.preset : budget.limit);
  }
  panel.addEventListener(
    'change',
    ({ target }) => {
      if (target.name === 'quality') budget.setQuality(target.value);
      if (target.name === 'limit') budget.setLimit(target.value);
      meter.hidden = !counter.checked;
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({ quality: budget.preset, limit: budget.limit, counter: counter.checked })
        );
      } catch {}
      update();
      resize();
    },
    { signal }
  );
  function update() {
    output.textContent = labels[budget.mode] + ' · ' + budget.fpsLimit + ' FPS target';
    if (!budget.frameMs) meter.textContent = 'Idle';
  }
  return {
    budget,
    update,
    report() {
      if (!meter.hidden && budget.frameMs > 0)
        meter.textContent = Math.round(1000 / budget.frameMs) + ' FPS';
    },
    idle() {
      if (!meter.hidden) meter.textContent = 'Idle';
    },
  };
}
