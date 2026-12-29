import { directory } from '../shared/catalog.js';

export function setupGuide(onOpen) {
  const guide = document.querySelector('#guide');
  const links = guide.querySelector('#guide-links');
  for (const [path, name] of Object.entries(directory)) {
    const a = document.createElement('a');
    a.textContent = name;
    a.href = '#' + path;
    links.append(a);
  }
  function open() {
    if (guide.open) return;
    onOpen();
    guide.showModal();
    guide.scrollTop = 0;
  }
  document.querySelector('#directory').onclick = open;
  document.querySelector('.online').onclick = () => {
    open();
    guide.querySelector('.crew').scrollIntoView({ block: 'nearest' });
  };
  document.querySelector('#guide-close').onclick = () => guide.close();
  guide.onclick = (e) => {
    if (e.target.closest('a')) guide.close();
    if (e.target !== guide) return;
    const { left, top, right, bottom } = guide.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
      guide.close();
  };
  window.addEventListener('keydown', (e) => {
    if (
      document.querySelector('dialog:is(#welcome, #tour)[open]') ||
      e.code !== 'KeyG' ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.repeat ||
      e.target.closest?.('input,textarea,select,[contenteditable]')
    )
      return;
    if (guide.open) guide.close();
    else open();
  });
  return guide;
}
