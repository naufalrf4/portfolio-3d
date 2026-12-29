import { travelAudio } from './travel.js';
import { greetings } from './lines.js';

export function operator(hero, sound, signal) {
  const panel = hero.querySelector('#operator');
  const name = panel.querySelector('strong');
  const caption = panel.querySelector('p');
  let hideTimer, greetingTimer, lastGreeting;
  function clear() {
    clearTimeout(hideTimer);
    clearTimeout(greetingTimer);
    panel.hidden = true;
    sound.stop('voice');
  }
  function transmit(pilot, line) {
    clear();
    if (hero.inert || document.hidden) return;
    name.textContent = pilot.name;
    caption.textContent = line.text;
    panel.style.setProperty('--face', pilot.id * 20 + '%');
    panel.dataset.clip = line.clip;
    panel.hidden = false;
    sound.say(pilot, line.clip);
    hideTimer = setTimeout(
      () => {
        panel.hidden = true;
      },
      Math.max(4550, line.text.length * 88)
    );
  }
  const travel = travelAudio(sound, transmit, clear);
  signal.addEventListener('abort', clear, { once: true });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) clear();
    },
    { signal }
  );
  return {
    ...travel,
    greet(pilot, welcome = false) {
      if (welcome && lastGreeting === pilot.id) return;
      clear();
      // Arrow-key browsing should settle on a pilot before the voice starts.
      greetingTimer = setTimeout(
        () => {
          if (hero.inert || document.hidden) return;
          lastGreeting = pilot.id;
          transmit(pilot, { clip: 'hello', text: greetings[pilot.id] });
        },
        welcome ? 0 : 210
      );
    },
  };
}
