export default async function motion() {
  const hero = document.querySelector('#world');
  const canvas = hero.querySelector('canvas');
  if (document.hidden || !hero.classList.contains('live') || hero.inert)
    throw new Error('Load the studio with WebGL enabled');
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const frames = () => Number(canvas.dataset.frames);
  // Startup and landing have finite animation windows. Let both finish
  // before sampling idle frames, with a bound for a stuck animation loop.
  async function idleFrames() {
    const end = performance.now() + 12000;
    do {
      const before = frames();
      // One slow frame is not a settled scene, especially after shader setup.
      await wait(750);
      if (frames() === before) break;
    } while (performance.now() < end);
    const start = frames();
    await wait(500);
    return frames() - start;
  }
  const result = {
    viewport: [innerWidth, innerHeight],
    buffer: [canvas.width, canvas.height],
    quality: canvas.dataset.quality,
    reduced: document.documentElement.classList.contains('still'),
  };
  result.studioIdleFrames = await idleFrames();
  const start = performance.now();
  const first = frames();
  let crossedBridge = false;
  hero.querySelector('.enter').click();
  document.querySelector('#begin').click();
  while (
    canvas.dataset.area !== 'About' ||
    hero.classList.contains('flying') ||
    hero.classList.contains('autowalk')
  ) {
    if (canvas.dataset.bridge === '0-1' && canvas.dataset.walk === 'About') crossedBridge = true;
    if (canvas.dataset.fallPhase !== 'none' || Number(canvas.dataset.respawns) > 0)
      throw new Error('Opening walk left the bridge');
    if (performance.now() - start > 22000) throw new Error('About roof not reached');
    await new Promise(requestAnimationFrame);
  }
  result.tripMs = Math.round(performance.now() - start);
  result.tripFrames = frames() - first;
  result.crossedBridge = crossedBridge;
  if (!result.reduced && !crossedBridge) throw new Error('Opening walk skipped the studio bridge');
  const cycle = hero.querySelector('.auto-slide');
  if (cycle.hidden !== result.reduced) throw new Error('Unexpected slideshow control visibility');
  if (!result.reduced) {
    const style = getComputedStyle(cycle);
    if (style.color === style.backgroundColor) throw new Error('Invisible hologram pause icon');
    cycle.click();
    if (cycle.getAttribute('aria-pressed') !== 'false') throw new Error('Slideshow did not pause');
    cycle.click();
    if (cycle.getAttribute('aria-pressed') !== 'true') throw new Error('Slideshow did not resume');
  }
  result.roofIdleFrames = await idleFrames();
  return result;
}
