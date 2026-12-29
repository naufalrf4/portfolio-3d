export default async function routes() {
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const failed = [];
  let assertions = 0;
  const check = (ok, test) => {
    assertions++;
    if (!ok) failed.push((location.hash || location.pathname) + ' ' + test);
  };
  const still = $('#still').getAttribute('aria-pressed') === 'true';
  const routes = [
    '/',
    '/overview',
    '/projects',
    '/achievements',
    '/playground',
    '/about',
    '/contact',
    '/services',
    '/links',
    '/ngl',
    '/projects/monevhub',
    '/publications',
    '/contact/meeting',
    '/guestbook',
    '/chat',
    '/auth/sign-in',
    '/auth/error',
    '/cv',
    '/404',
    '/outside',
  ];
  const path = () => location.pathname;
  async function settle(route) {
    const stop = performance.now() + 4500;
    while (
      performance.now() < stop &&
      (path() !== route || !$('#transit').hidden || $('#panel').hidden !== (route === '/'))
    ) {
      await wait(20);
    }
    await new Promise(requestAnimationFrame);
    check(path() === route && $('#panel').hidden === (route === '/'), 'destination ' + route);
  }
  async function go(route) {
    const a = $('a[data-path="' + route + '"]:not([data-resume])');
    if (a) a.click();
    else {
      history.pushState(null, '', route);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    await wait(32);
    await settle(route);
  }
  try {
    if (!still) $('#still').click();
    await document.fonts.ready;
    const original = $('#world canvas');
    check($('audio').loop && $('audio').preload === 'none', 'radio streams on playback');
    for (const control of all('.logo, #directory, .chat')) {
      const label = control.cloneNode(true);
      for (const icon of label.querySelectorAll('[aria-hidden=true]')) icon.remove();
      check(
        control.getAttribute('aria-label')?.includes(label.textContent.trim()),
        'spoken name includes ' + label.textContent.trim()
      );
    }
    for (const route of routes) {
      await go(route);
      const home = route === '/';
      const area = home ? $('#main') : $('.reader');
      const heading = home ? $('.hero h1') : $('#content h1');
      check(heading && heading.getClientRects().length, 'visible title');
      if (route === '/playground' || route === '/contact/meeting') {
        check(
          $('#content :is(h2, h3)')?.tagName === 'H2',
          'first section after the title has a level two heading'
        );
      }
      if (route === '/services') {
        const samples = all('.ra-sample');
        check(
          samples.length === 4 &&
            samples.every((sample) => sample.querySelector('svg')) &&
            !$('#content a[data-path^="/projects"]'),
          'four illustrated service descriptions without project links'
        );
      }
      if (route === '/projects') check(!$('#content .award-preview'), 'Work shows projects only');
      if (route === '/about') {
        check(
          $('#content .award-preview a[data-path="/achievements"] .award-photo img'),
          'achievement preview links to full results'
        );
      }
      if (route === '/achievements') {
        const awards = all('#award-list .award-result');
        check(
          awards.length === 6 &&
            awards[0].open &&
            awards.every(
              (entry) =>
                entry.querySelector('summary img') &&
                entry.querySelector('.award-report p')?.textContent.trim()
            ),
          'illustrated competition results and reports'
        );
        const next = awards[1];
        next.querySelector('summary').click();
        check(
          next.open && next.querySelector('.award-report').getClientRects().length,
          'read another result'
        );
        next.querySelector('summary').click();
        check(!next.open, 'close result');
      }
      if (route === '/playground') {
        const end = performance.now() + 4500;
        while (!$('[data-leaders]')?.textContent && performance.now() < end) await wait(20);
        check(
          all('[data-pick] span')
            .map((el) => el.textContent)
            .join('|') === 'Packet Rush|Echo Grid|Circuit Flip|Skyline Sprint' &&
            !$('#content canvas') &&
            $('#arc-name')?.required &&
            $('[value=ranked]').hidden &&
            /offline practice/i.test($('[data-leaders]').textContent),
          'Play opens the offline arcade lobby'
        );
        for (const id of ['echo', 'circuit', 'sprint', 'rush']) {
          const pick = $('[data-pick="' + id + '"]');
          const previous = $('.arc-instructions').textContent;
          pick.click();
          check(
            pick.getAttribute('aria-pressed') === 'true' &&
              all('[data-pick][aria-pressed=true]').length === 1 &&
              $('.arc-instructions').textContent !== previous,
            'choose ' + id
          );
        }
      }
      if (route === '/cv') {
        check(
          $('#cv-reader #cv-page') &&
            $('#cv-view').hidden &&
            /preview is offline/i.test($('#cv-status').textContent) &&
            !$('#cv-reader :is(a,iframe,embed,object), [download]'),
          'embedded CV viewer gives an offline notice with no download'
        );
      }
      check($('#world').inert === !home, 'inactive world');
      check(
        (heading?.textContent === 'Off the map.') === ['/404', '/outside'].includes(route),
        'route heading'
      );
      check(document.activeElement === area, 'reader focus');
      check(
        area.scrollWidth <= area.clientWidth + 1 &&
          document.documentElement.scrollWidth <= innerWidth,
        'overflow ' + area.scrollWidth + '/' + area.clientWidth
      );
      check($('#world canvas') === original, 'same playfield');
      check($('#transit').hidden, 'motion preference');
      const canonical = 'https://3d.naufalrf.net' + (route === '/outside' ? '/404' : route);
      const json = JSON.parse($('script[type="application/ld+json"]').textContent);
      check(
        $('link[rel="canonical"]').href === canonical && json.url === canonical,
        'canonical and structured URL'
      );
      check(
        $('meta[property="og:title"]').content === document.title &&
          $('meta[name="twitter:title"]').content === document.title &&
          json.name === document.title,
        'updated title'
      );
      check(
        $('meta[property="og:image"]').content === json.image &&
          $('meta[name="twitter:image"]').content === json.image,
        'updated social images'
      );
      check($('meta[name="description"]').content === json.description, 'updated description');
      const privatePage = [
        '/auth/error',
        '/auth/sign-in',
        '/chat',
        '/ngl',
        '/cv',
        '/404',
        '/outside',
      ].includes(route);
      check(
        $('meta[name="robots"]').content.startsWith(privatePage ? 'noindex' : 'index'),
        'index policy'
      );
      const section = route.split('/')[1];
      if (['projects', 'playground', 'about', 'contact'].includes(section))
        check($('#nav [aria-current]')?.dataset.path === '/' + section, 'parent nav');
    }
    await go('/projects');
    check(all('.archive a').length === 25, 'portfolio snapshot count');
    check(
      new Set(all('.archive img').map((img) => img.src)).size === 25,
      'each project has its own cover'
    );
    check($('.archive').scrollWidth <= $('.archive').clientWidth + 1, 'project grid fits reader');
    $('[data-slide="-1"]').click();
    check($('.feature:not([hidden])').dataset.path === '/projects/aira-camp', 'previous wraps');
    $('[data-slide="1"]').click();
    check($('.feature:not([hidden])').dataset.path === '/projects/digistar-club', 'next wraps');
    for (const [tag, total] of Object.entries({
      Hardware: 3,
      Web: 20,
      Desktop: 2,
      AI: 6,
      Creative: 4,
      Infra: 5,
      All: 25,
    })) {
      $('[data-filter="' + tag + '"]').click();
      check(all('.archive a:not([hidden])').length === total, 'filter ' + tag);
    }
    await go('/about');
    check(
      $('[data-portrait]')?.alt === 'Naufal Rizqullah Firdaus' &&
        $('.profile-actions [data-path="/cv"]'),
      'profile image and CV remain together'
    );
    check(
      all('#journey .profile-track').length === 4 && $('[data-history="Work"] .profile-mark img'),
      'illustrated work timeline'
    );
    $('[data-skill="1"]').click();
    check($('.profile-expertise details[open] p').innerText.includes('ESP32'), 'skill detail');
    await go('/links');
    check(
      !!$('.social-lists a[data-path="/ngl"]') && !!$('.social-lists a[data-path="/"]'),
      'public portfolio and mailbox stay in-world'
    );
    check(all('.social-lists .profile-symbol svg').length === 4, 'four public profile icons');
    check(all('.social-lists a').length === 7, 'all seven published links');
    check(!$('#guide-links a[target]'), 'all guide links stay in the current tab');
    check(
      $('#guide-links a[href="/cv"]') &&
        all('a[href="/cv"]').every(
          (link) => link.dataset.path === '/cv' && !link.target && !link.hasAttribute('download')
        ),
      'CV links target the internal viewer'
    );
    await go('/ngl');
    const anon = $('#ngl-text');
    anon.value = '     ';
    anon.dispatchEvent(new Event('input'));
    check($('#ngl-form .btn').disabled, 'anonymous whitespace rejected');
    anon.value = 'Visit <b>Echo</b>';
    anon.dispatchEvent(new Event('input'));
    $('#ngl-form').requestSubmit();
    check(
      $('.ngl-result blockquote')?.textContent === anon.value && !$('.ngl-result b'),
      'anonymous preview is text'
    );
    $('[data-edit]').click();
    check(!$('#ngl-form').hidden && !!anon.value, 'resume draft');
    await go('/auth/sign-in');
    check(!$('#login') && !$('#content form'), 'legacy link has no sign-in');
    $('#content a[data-path="/guestbook"]').click();
    await settle('/guestbook');
    check(
      $('.reader-toolbar a[aria-current="page"]')?.dataset.path === '/guestbook',
      'wall is the current reader'
    );
    check(
      !$('#note, #logout, #content form, #content a[data-path^="/auth/"]'),
      'anonymous preview has no write controls'
    );
    check(/read only/i.test($('#write-note')?.textContent), 'offline guestbook is read only');
    check(all('#notes .wall-entry').length === 6, 'offline pilot notes');
    check($('#notes .pilot-portrait'), 'illustrated wall');
    if (matchMedia('(max-height: 580px) and (orientation: landscape)').matches) {
      const bottom = $('.reader').getBoundingClientRect().bottom;
      for (const control of ['aside', '.chat']) {
        check($(control).getBoundingClientRect().top >= bottom, control + ' clears the reader');
      }
      check($('#notes .wall-entry p').getBoundingClientRect().top < bottom, 'first note in view');
    }
    await go('/chat');
    for (const [choice, word] of [
      ['no', 'cancelled'],
      ['yes', 'Confirmed'],
    ]) {
      $('#ask input').value = 'meeting';
      $('#ask').requestSubmit();
      $('[data-decision="' + choice + '"]').click();
      check($('#thread').innerText.includes(word), 'confirm ' + choice);
    }
    for (const route of ['/contact', '/contact/meeting']) {
      await go(route);
      if (route === '/contact/meeting') {
        $('#call-picker [data-day]:enabled').click();
        $('#call-picker [data-slot]').click();
      }
      const form = $('form');
      check(!form.checkValidity(), 'required fields');
      for (const input of form.querySelectorAll('textarea,input')) {
        input.value =
          input.type === 'tel'
            ? '+12025550162'
            : input.type === 'email'
              ? 'test@example.invalid'
              : 'Test';
      }
      form.requestSubmit();
      check(!!form.querySelector('output').value, 'form preview');
    }
    await go('/playground');
    $('[data-pick=circuit]').click();
    $('#arc-name').value = 'Test Pilot';
    $('[value=practice]').click();
    const bits = () => all('.arc-pads button').map((el) => el.getAttribute('aria-pressed'));
    const previous = bits();
    $('.arc-pads button').click();
    check(
      previous.length === 9 &&
        bits().every((bit, i) => (bit !== previous[i]) === [0, 1, 3].includes(i)),
      'Circuit corner switches only its neighbors'
    );
    $('[data-quit]').click();
    check(
      !$('.arc-pads') && document.activeElement === $('#arc-name'),
      'quit restores arcade keyboard focus'
    );
    if ($('#menu').getClientRects().length) {
      $('#menu').click();
      check($('#nav').classList.contains('open'), 'mobile menu');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      check(document.activeElement === $('#menu'), 'menu escape focus');
    }
    await go('/');
    const wasPaused = $('audio').paused;
    $('#expand').click();
    $('#mute').click();
    check($('audio').muted, 'mute');
    $('#mute').click();
    $('#expand').click();
    check($('audio').paused === wasPaused, 'mute keeps the current playback state');
    check(
      !performance
        .getEntriesByType('resource')
        .some((r) => r.name.includes('/api/') && !r.name.endsWith('/api/session')),
      'snapshot mode checks session only'
    );
  } catch (error) {
    failed.push(error.message);
  } finally {
    if (!still) $('#still').click();
  }
  return { width: innerWidth, height: innerHeight, routes: routes.length, assertions, failed };
}
