// Shared preference for the persistent world and any newly opened reader.
export function motionPreference(button) {
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = new EventTarget();
  function set(value) {
    document.documentElement.classList.toggle('still', value);
    reduced.matches = value;
    button.setAttribute('aria-pressed', String(value));
    reduced.dispatchEvent(new Event('change'));
  }
  set(system.matches);
  system.onchange = (event) => set(event.matches);
  button.onclick = () => set(!reduced.matches);
  return reduced;
}
