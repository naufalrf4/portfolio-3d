export default async function hero(mode = 'standard') {
  const reduced = document.documentElement.classList.contains('still');
  const result = {
    width: innerWidth,
    height: innerHeight,
    mode,
    reduced,
    assertions: 0,
    failed: [],
    skipped: [],
    belowFold: [],
  };
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const check = (ok, label) => {
    result.assertions++;
    if (!ok) result.failed.push(label);
    return !!ok;
  };
  const deadline = performance.now() + (mode === 'standard' ? 25000 : 45000);
  async function until(condition, label) {
    while (!condition() && performance.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return check(condition(), label);
  }
  const live = () => Number($('.hero.live canvas')?.dataset.frames) > 0;
  const active = () => $('.roles [aria-pressed=true]');
  function hitTest(el) {
    const name = el.getAttribute('aria-label') || el.innerText.trim();
    let box = el.getBoundingClientRect();
    const label = name + ' at ' + [box.x, box.y].map(Math.round).join(',');
    check(
      box.width > 0 &&
        box.height > 0 &&
        box.left >= -1 &&
        box.right <= document.documentElement.clientWidth + 1,
      label + ' horizontal bounds'
    );
    if (box.bottom > innerHeight || box.top < 0) {
      result.belowFold.push(name);
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      box = el.getBoundingClientRect();
    }
    check(
      el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)),
      label + ' center obscured'
    );
    scrollTo({ top: 0, behavior: 'instant' });
  }
  function fallback() {
    const img = $('.print img');
    check(img?.naturalWidth && getComputedStyle(img).visibility === 'visible', 'fallback image');
    check(!$('.hero.live') && !$('.orbit')?.getClientRects().length, 'inactive orbit controls');
    const last = $('.roles button:last-child');
    last?.click();
    check(last && active() === last, 'roles work without WebGL');
    last?.focus();
    last?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    );
    check(
      active() === $('.roles button') && document.activeElement === last,
      'role arrow wraps without stealing focus'
    );
    $('.roles button')?.click();
  }
  async function navigate(path) {
    const old = $('#content h1');
    const menu = $('#menu');
    const nav = $('#nav a[data-path="' + path + '"]');
    if (nav && menu.getClientRects().length && !$('#nav').getClientRects().length) menu.click();
    (nav || $('#content a[data-path="' + path + '"]')).click();
    await until(
      () =>
        location.pathname === path &&
        (!old || !old.isConnected) &&
        $('#transit').hidden &&
        $('#panel').hidden === (path === '/'),
      'navigate ' + path
    );
    const section = '/' + path.split('/')[1];
    check($('#nav [aria-current]')?.dataset.path === section, 'active link ' + path);
  }
  try {
    if (!check($('.hero') && !document.hidden, 'open Home in a visible tab')) return result;
    scrollTo({ top: 0, behavior: 'instant' });
    await until(() => document.fonts.status === 'loaded', 'local fonts settled');
    if (mode === 'fallback') {
      await until(() => $('.print img')?.complete, 'illustration loaded');
      fallback();
      return result;
    }
    if (!(await until(live, 'hero first frame'))) return result;
    const canvas = $('.hero canvas');
    if (mode === 'loss') {
      const ext = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if (!ext) result.skipped.push('WEBGL_lose_context unavailable');
      else {
        ext.loseContext();
        await until(() => !$('.hero.live') && $('.print img')?.complete, 'lost context fallback');
        fallback();
      }
      return result;
    }
    if (mode === 'lifecycle') {
      await navigate('/projects');
      check(canvas.isConnected && $('#world').inert, 'Work pauses playfield');
      const frames = canvas.dataset.frames;
      await new Promise((r) => setTimeout(r, 300));
      check(canvas.dataset.frames === frames, 'paused under reader');
      await navigate('/playground');
      await until(() => $('[data-leaders]')?.textContent, 'arcade lobby mounted');
      check(
        all('[data-pick]').length === 3 && !$('#content canvas'),
        'three games wait for a choice'
      );
      const start = (game) => {
        $('[data-pick="' + game + '"]').click();
        $('#arc-name').value = 'Test Pilot';
        $('[value=practice]').click();
      };
      start('rush');
      const arcade = $('[data-arcade] canvas');
      check(
        arcade?.getContext('2d') &&
          document.activeElement === arcade &&
          $('.arc-stage').dataset.state === 'playing',
        'Packet Rush starts and focuses its own canvas'
      );
      $('[data-quit]').click();
      check(
        !arcade.isConnected && document.activeElement === $('#arc-name'),
        'quitting releases the track and restores lobby focus'
      );
      start('echo');
      const echo = $('.arc-pads');
      check(
        echo.children.length === 9 && $('.arc-stage').dataset.state === 'watching',
        'Echo Grid starts with a demonstration'
      );
      $('[data-quit]').click();
      start('circuit');
      const pads = $('.arc-pads');
      check(
        !echo.isConnected &&
          pads.children.length === 9 &&
          document.activeElement === pads.firstElementChild,
        'Circuit Flip replaces the previous pads'
      );
      const before = pads.firstElementChild.getAttribute('aria-pressed');
      await navigate('/');
      await until(live, 'home remounted');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
      check(
        !pads.isConnected && pads.firstElementChild.getAttribute('aria-pressed') === before,
        'arcade inputs stop when leaving Play'
      );
      check(all('main canvas').length === 1, 'single remounted canvas');
      check($('#world canvas') === canvas && !$('#world').inert, 'original playfield resumed');
      return result;
    }
    await until(
      () =>
        !$('main')
          .getAnimations()
          .some((a) => a.playState === 'running'),
      'page transition ended'
    );
    const titleBox = $('.hero h1').getBoundingClientRect();
    check(
      titleBox.top >= $('header').getBoundingClientRect().bottom - 2,
      'title clear of navigation'
    );
    check(
      titleBox.bottom < innerHeight && titleBox.left >= 0 && titleBox.right <= innerWidth,
      'title within viewport'
    );
    const buttons = all('.roles button');
    check(buttons.length === 6, 'six roles');
    check(
      $('.enter')?.textContent.trim() === 'Explore city' && !$('.enter').disabled,
      'city entry is ready'
    );
    const computer = $('.scene-tools .inspect[data-command="computer"]');
    check(
      computer?.getClientRects().length && computer.textContent.trim() === 'Enter computer',
      'direct computer entry'
    );
    const controls =
      'header a, #menu, #help, #fullscreen, #directory,.prev,.next,.how-to, .roles button, .actions a, .enter, .orbit button, .inspect, .radio button, .chat';
    all(controls)
      .filter((el) => el.getClientRects().length)
      .forEach(hitTest);
    if ($('#menu').getClientRects().length) {
      $('#menu').click();
      all('#nav a').forEach(hitTest);
      $('#menu').click();
    }
    check(
      all('#nav a')
        .map((a) => a.dataset.path)
        .join(' ') === '/ /projects /playground /about /contact',
      'primary routes'
    );
    check($('.actions a[data-path="/projects"]'), 'direct work link');
    const cv = $('header a[href="/cv"]');
    check(
      cv?.dataset.path === '/cv' && !cv.target && !cv.hasAttribute('download'),
      'CV opens inside the portfolio reader'
    );
    const titles = new Set(),
      callsigns = new Set(),
      palettes = new Set();
    for (const button of buttons) {
      button.click();
      check(
        active() === button && all('.roles [aria-pressed=true]').length === 1,
        button.textContent + ' selected'
      );
      titles.add($('.identity p').textContent.trim());
      callsigns.add($('.callsign strong').textContent.trim());
      check(
        /^EARTH-\d{2,3}$/.test($('.earth strong').textContent) &&
          button.title ===
            $('.callsign strong').textContent + ' · ' + $('.earth small').textContent,
        'pilot matches the universe badge'
      );
      check($('.hero h1').textContent === 'Naufal', 'owner name stays in place');
      const link = $('.role-work');
      check(link.dataset.path.startsWith('/projects'), 'role work link');
      hitTest(link);
      const style = getComputedStyle($('.hero'));
      palettes.add(
        ['--red', '--cyan'].map((name) => style.getPropertyValue(name).trim()).join(' ')
      );
      check(
        document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        button.textContent + ' page width'
      );
      if (reduced)
        check(
          !$('.hero')
            .getAnimations({ subtree: true })
            .some((a) => a.playState === 'running'),
          'reduced motion ' + button.textContent
        );
    }
    check(
      titles.size === 6 && palettes.size === 6 && callsigns.size === 6,
      'distinct titles and palettes'
    );
    buttons[0].click();
    const reset = $('.orbit [aria-label="Reset camera"]');
    const key = (key) =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true })
      );
    canvas.focus({ preventScroll: true });
    check(document.activeElement === canvas, 'keyboard focus on canvas');
    reset.click();
    const { yaw, pitch, frames } = canvas.dataset;
    check(
      [yaw, pitch].every((value) => Number.isFinite(Number(value))),
      'finite camera targets'
    );
    key('ArrowRight');
    check(
      active() === buttons[1] && $('.callsign strong').textContent === 'Byte',
      'choose with keyboard'
    );
    key('ArrowLeft');
    check(active() === buttons[0], 'back to first pilot');
    key('ArrowUp');
    check(canvas.dataset.pitch !== pitch, 'change pitch');
    reset.click();
    check(canvas.dataset.yaw === yaw && canvas.dataset.pitch === pitch, 'restore camera');
    key('Enter');
    check(active() === buttons[1], 'Enter advances role');
    await until(() => Number(canvas.dataset.frames) > Number(frames), 'render after input');
    buttons[0].click();
    canvas.blur();
    $('#help').click();
    check(!$('#controls').hidden && document.activeElement === $('#help-close'), 'settings focus');
    $('#help-close').click();
    check($('#controls').hidden && document.activeElement === $('#help'), 'settings return focus');
    $('main').focus();
  } catch (error) {
    result.failed.push(error.message);
  }
  return result;
}
