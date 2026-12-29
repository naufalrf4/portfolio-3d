import { metadata } from '../shared/catalog.js';

// Direct links start on the HTML reader. The entry effect never waits for WebGL or data.
export function openGate(pilot, path, signal) {
  const gate = document.querySelector('#route-gate');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!gate || reduced.matches || document.hidden) return;
  const life = new AbortController();
  const once = { once: true, signal: life.signal };
  const end = () => {
    clearTimeout(timer);
    life.abort();
    gate.hidden = true;
  };
  const timer = setTimeout(end, 1060);
  gate.dataset.skill = pilot.skill;
  gate.style.setProperty('--face', pilot.id * 20 + '%');
  gate.querySelector('strong').textContent = metadata(path).label;
  gate.querySelector('small').textContent =
    pilot.name + ' / ' + pilot.ability + ' · ' + pilot.city + ' / EARTH-' + pilot.earth;
  gate.hidden = false;
  gate.addEventListener(
    'animationend',
    (event) => {
      if (event.target === gate) end();
    },
    { signal: life.signal }
  );
  window.addEventListener('keydown', end, once);
  window.addEventListener('pointerdown', end, once);
  window.addEventListener('wheel', end, { ...once, passive: true });
  signal.addEventListener('abort', end, once);
  reduced.addEventListener('change', end, once);
}
