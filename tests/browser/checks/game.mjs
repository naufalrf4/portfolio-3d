export default async function game() {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const canvas = $('#world canvas');
  const tick = () => new Promise(requestAnimationFrame);
  const failed = [];
  const result = { width: innerWidth, height: innerHeight, assertions: 0, failed };
  const check = (v, label) => {
    result.assertions++;
    if (!v) failed.push(label);
  };
  const visible = (e) => e && e.getClientRects().length;
  const click = (s) => $(s).click();
  const key = (code) =>
    canvas.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: code, code })
    );
  const label = (e) =>
    e.getAttribute('aria-label') || e.innerText.trim().slice(0, 28) || e.className;
  function inspect(e, scroll = false) {
    if (!visible(e)) return;
    if (scroll) e.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const b = e.getBoundingClientRect(),
      x = b.left + b.width * 0.5,
      y = b.top + b.height * 0.5;
    check(
      b.left >= -1 && b.right <= innerWidth + 1 && y > 0 && y < innerHeight,
      label(e) + ' clipped'
    );
    check(e.contains(document.elementFromPoint(x, y)), label(e) + ' obscured');
  }
  try {
    const still = $('#still').getAttribute('aria-pressed') === 'true';
    if (!still) click('#still');
    click('.how-to');
    check(!$('#controls').hidden, 'guide opens');
    $$('#controls button')
      .filter(visible)
      .forEach((b) => inspect(b, true));
    click('#help-close');
    click('.enter');
    check($('#welcome').open && document.activeElement.id === 'begin', 'welcome and focus');
    check(
      $('#welcome [data-game-audio]').getAttribute('aria-pressed') === 'true',
      'pilot audio defaults on'
    );
    check($('.earth strong').textContent.startsWith('EARTH-'), 'universe label');
    $$('#welcome button').forEach((b) => inspect(b, true));
    click('#begin');
    await tick();
    await tick();
    check(canvas.dataset.area === 'About', 'About after Play');
    check($('#world.roaming') && !$('#world.inspecting'), 'third person');
    const dock = $('.radio').getBoundingClientRect();
    click('#expand');
    const open = $('.radio').getBoundingClientRect();
    const deck = $('#deck').getBoundingClientRect();
    check(
      open.x === dock.x && open.width === dock.width && open.y === dock.y,
      'radio controls remain anchored'
    );
    check(
      deck.left >= 0 && deck.right <= innerWidth && deck.top >= 0 && deck.bottom <= open.top,
      'radio panel fits'
    );
    check(document.activeElement.matches('#deck input'), 'keyboard reaches the volume control');
    click('#expand');
    $$('.travel button,.online,.radio button,.chat,#stick').forEach((b) => inspect(b));
    check($('.screen-controls small').textContent.startsWith('01'), 'first profile item');
    check(
      $('.frame-count small').getBoundingClientRect().height < 20,
      'single-line hologram count'
    );
    click('[data-command=later]');
    check($('.screen-controls small').textContent.startsWith('02'), 'second profile item');
    key('BracketLeft');
    check($('.screen-controls small').textContent.startsWith('01'), 'keyboard previous');
    key('KeyM');
    await tick();
    check(!$('#map').hidden, 'map shortcut');
    check(document.activeElement.matches('[data-mode=walk]'), 'map focuses current mode');
    key('KeyE');
    await tick();
    check($('#panel').hidden && !$('#map').hidden, 'no station input through map');
    key('KeyM');
    check($('#map').hidden && document.activeElement.matches('.map-toggle'), 'M restores focus');
    key('KeyM');
    check($$('.destinations button').length === 13, '13 stops');
    check($$('.route-lines line').length === 16, '16 skywalks');
    for (const el of $$('#map button')) inspect(el, true);
    click('[data-mode=ride]');
    const names = [
      'Studio',
      'About',
      'Services',
      'Guestbook',
      'Work',
      'Contact',
      'Meeting',
      'Assistant',
      'Achievements',
      'Publications',
      'CV',
      'Links',
      'Anonymous Message',
    ];
    const destinations = $$('.destinations button');
    check(
      destinations.every(
        (button, i) => button.textContent.trim() === String(i + 1).padStart(2, '0') + ' ' + names[i]
      ),
      'map numbers match the guided route'
    );
    check(
      !destinations.some((button) => button.textContent.includes('Play')),
      'Play stays inside the computer'
    );
    for (let i = 0; i < names.length; i++) {
      if ($('#map').hidden) click('.map-toggle');
      destinations[i].click();
      await tick();
      await tick();
      check(
        canvas.dataset.area === names[i] && Number(canvas.dataset.position.split(',')[1]) >= 0,
        'landed ' + names[i]
      );
      check($('.place').textContent === names[i] && $('#map').hidden, 'location ' + names[i]);
      const call = $('#operator');
      check(
        visible(call) &&
          call.dataset.clip ===
            (names[i] === 'Anonymous Message' ? 'ngl' : names[i].toLowerCase()) &&
          call.querySelector('strong').textContent === $('#world').dataset.pilot &&
          call.querySelector('p').textContent.length > 0,
        'pilot introduction at ' + names[i]
      );
      const rect = call.getBoundingClientRect();
      for (const control of $$('.travel button,.radio button,.chat,#stick').filter(visible)) {
        const b = control.getBoundingClientRect();
        check(
          b.left >= rect.right ||
            b.right <= rect.left ||
            b.top >= rect.bottom ||
            b.bottom <= rect.top,
          'comms overlaps ' + label(control) + ' at ' + names[i]
        );
      }
      check(
        $$('.destinations button[aria-pressed=true]').length === 1 &&
          destinations[i].getAttribute('aria-pressed') === 'true',
        'active pin ' + names[i]
      );
      check(
        $('.travel-actions [data-command="fly"] span').textContent ===
          'To ' + names[(i + 1) % names.length],
        'next destination after ' + names[i]
      );
      inspect($('[data-command=visit]'));
      inspect($('.travel-actions [data-command=fly]'));
      inspect($('.map-toggle'));
    }
    key('KeyR');
    await tick();
    check(canvas.dataset.power === '0', 'scanner skill');
    key('KeyV');
    await tick();
    check(canvas.dataset.wave === 'true', 'greeting');
    key('KeyG');
    check($('#guide').open, 'open directory');
    await tick();
    check(
      $$('#guide-links a').length === 15 &&
        $('#guide-links a[href="/achievements"]') &&
        $('#guide-links a[href="/playground"]'),
      'full navigation'
    );
    click('#guide-close');
    check(!$('#guide').open, 'close directory');
    const slot = $('.place').getBoundingClientRect();
    click('.loadout');
    await tick();
    check($('.notice').hidden && visible($('.earth.show')), 'switch replaces the last pilot hint');
    if (innerWidth <= 530 && innerWidth < innerHeight) {
      const tag = $('.earth.show').getBoundingClientRect();
      const bar = $('.position-hud').getBoundingClientRect();
      check(
        Number(getComputedStyle($('.earth')).zIndex) >
          Number(getComputedStyle($('.travel')).zIndex),
        'universe tag is on top of the location label'
      );
      check(
        Math.abs(tag.x - slot.x) <= 1 &&
          tag.width === slot.width &&
          tag.top >= bar.top &&
          tag.bottom <= bar.bottom,
        'universe tag fits the location slot above the holograms'
      );
      inspect($('.loadout'));
    }
    key('Home');
    await tick();
    check(!$('#world.roaming'), 'selector reset');
    if (!still) click('#still');
  } catch (e) {
    failed.push(e.message);
  }
  return result;
}
