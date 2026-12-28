import { savedAwards, savedExperience, savedPublications } from './editorial.js';
import { serviceExample } from './reader-art.js';
import { scene } from '../play/scene.js';
import { projectPath } from './project-reader.js';
import { socialPage } from '../social/reader.js';
import { asset } from '../../shared/assets.js';
import { work, archive, caseStudy } from './projects.js';
import { assistantPage, bookingPage } from '../forms/interactions.js';
export const skills = [
  [
    'Software',
    'I build web interfaces with React and TypeScript, and APIs with Node.js and Laravel.',
  ],
  ['Hardware & IoT', 'I calibrate sensors and send ESP32 readings to dashboards over MQTT.'],
  ['Infrastructure', 'I package services with Docker and deploy web applications to Cloudflare.'],
  [
    'AI & automation',
    'I use n8n to connect repetitive tasks and coding agents to explore implementations.',
  ],
  [
    'Creative coding',
    'Here I’m exploring how geometry, print textures and light respond to a pointer.',
  ],
];
const experiments = [
  ['knot', 'Ink knot', 'Three.js · Drag to rotate'],
  ['report', 'From notes to drafts', 'AI · Interaction study'],
  ['sensor', 'Signal bench', 'Hardware & IoT · Simulation'],
  ['dots', 'Print screen', 'Creative coding · Halftone'],
];
export const link = (path, name, style = 'btn') =>
  `<a class="${style}" href="${path.startsWith('/') ? '#' : ''}${path}">${name} <span aria-hidden="true">↗</span></a>`;
const title = (label, name) => `<div class="eyebrow">${label}</div><h1>${name}</h1>`;
const section = (name, body, id) =>
  `<section${id ? ` id="${id}"` : ''}><h2>${name}</h2>${body}</section>`;
const service = (name, text, category, index) =>
  `<section class="ra-service"><h2>${name}</h2><p>${text}</p>${link('/projects?focus=' + category, category + ' projects', 'plain')}${serviceExample(index)}</section>`;
const list = (items, root) =>
  items
    .map(
      ([slug, name, type, desc], i) =>
        `<a class="row${root === 'projects' ? ' ra-feature' : ''}" href="#/${root}/${slug}" data-type="${type}">${root === 'projects' ? `<img class="ra-thumb" src="${asset('work/' + slug + '.webp')}" width="480" height="270" loading="lazy" decoding="async" alt="">` : ''}<small>0${i + 1}</small><div><h3>${name}</h3>${desc ? `<p>${desc}</p>` : ''}</div><small>${type}</small><span aria-hidden="true">↗</span></a>`
    )
    .join('');
const expertise = () =>
  section(
    'Technical expertise',
    `<div class="skills"><div>${skills.map(([name], i) => `<button data-skill="${i}" aria-pressed="${!i}">${name}</button>`).join('')}</div><p aria-live="polite">${skills[0][1]}</p></div><noscript>${skills
      .slice(1)
      .map(([name, text]) => `<p><strong>${name}</strong> · ${text}</p>`)
      .join('')}</noscript>`
  );
const awards = section('Achievements', `<div id="award-list">${savedAwards}</div>`, 'awards');
const elsewhere = section(
  'Elsewhere',
  `<div id="article-list">${savedPublications}</div>`,
  'elsewhere'
);
const experience = section('Experience', `<div id="experience">${savedExperience('Work')}</div>`);
const education = section('Education', `<div id="education">${savedExperience('Education')}</div>`);
const intro = 'I’m Naufal Rizqullah Firdaus, a product and creative engineer based in Indonesia.';
const story = section(
  'My journey',
  `<p>From a hardware engineering internship to product engineering, I’ve worked on both sides of the screen.</p>${link('/about', 'About me', 'plain')}`
);
const contact = section('Let’s build something.', link('/contact', 'Get in touch'));
const article = link('/publications/ink-knot', 'Drawing a knot with triangles', 'plain');
const email = '<a href="mailto:contact@naufalrf.net">contact@naufalrf.net</a>';
const social =
  '<a href="https://github.com/naufalrf4">GitHub ↗</a> · <a href="https://linkedin.com/in/naufalrf">LinkedIn ↗</a>';
const preview = '<small class="demo-label">Local demo · No data sent</small>';
const form = (id, fields, submit, live = false) =>
  `<form id="${id}" method="post">${live ? '' : preview}${fields}<button class="btn" type="submit">${submit} →</button><output aria-live="polite"></output></form><noscript><p>Enable JavaScript to use this form.</p></noscript>`;
const message =
  '<label>Message<textarea name="message" required maxlength="500" rows="3"></textarea></label>';
const nameEmail =
  '<label>Name<input name="name" required maxlength="100" autocomplete="name"></label><label>Email<input name="email" type="email" autocomplete="email" maxlength="255" required></label>';
const cv = `<h2>Naufal Rizqullah Firdaus</h2><p>Product Engineer / Creative Engineer · Indonesia</p><p>${email}</p>${experience}${education}<p>Skills · TypeScript, React, Node.js, ESP32, MQTT, Docker, n8n</p>`;
export function page(path, signed = false, notes = [], config = {}) {
  if (path === '/links' || path === '/ngl') return socialPage(path, config);
  const live = config?.live;
  const missing = title('404 / Missing page', 'Off the map.') + link('/', 'Back home');
  if (projectPath.test(path)) {
    const local = caseStudy(path.slice('/projects/'.length));
    if (local) return local;
    if (!config?.reads) return missing;
    return (
      title('Work', 'Project overview.') +
      '<p role="status">Loading project details…</p>' +
      link('/projects', 'All work', 'plain')
    );
  }
  switch (path) {
    case '/services':
      return (
        title('Collaborate with Naufal', 'Services.') +
        service(
          'Software engineering',
          'I build web interfaces, APIs and the deployment workflows that keep them running.',
          'Web',
          0
        ) +
        service(
          'Hardware & IoT',
          'I connect sensors and devices to dashboards, from ESP32 prototypes to photo booths.',
          'Hardware',
          1
        ) +
        service(
          'AI & automation',
          'I build tools that turn routine tasks into small, reviewable steps.',
          'AI',
          2
        ) +
        contact
      );
    case '/overview':
      return `<h1>Field notes.</h1><div><p class="lead">${intro} I build software, wire up hardware and explore AI workflows.</p>${expertise()}${section('Featured projects', list(work.slice(0, 2), 'projects'))}${section('Engineering interests', '<p>How does a noisy sensor become a useful signal? When should an AI draft wait for a human decision? Those are the questions I like prototyping.</p>')}${story}${section('Playground', list(experiments.slice(0, 1), 'playground'))}${contact}</div>`;
    case '/projects':
      return title('Selected projects', 'Work.') + archive() + awards;
    case '/playground':
      return (
        title('Experiments & technical explorations', 'Play.') +
        scene() +
        section('Experiments', list(experiments, 'playground')) +
        section('Publications', article + link('/publications', 'Archive', 'plain'))
      );
    case '/about':
      return (
        title('Naufal Rizqullah Firdaus', 'About me.') +
        `<img class="portrait" src="${asset('avatar.webp')}" alt="Naufal, nauatdev avatar"><p class="lead">${intro}</p><h2>Engineering philosophy</h2><p>I start with the person holding the device. What do they need to see, change or trust?</p>` +
        expertise() +
        experience +
        education +
        awards +
        section(
          'Services',
          '<p>Web applications, hardware prototypes and AI workflow automation.</p>' +
            link('/contact', 'Collaborate') +
            link('/cv', 'Download CV', 'plain'),
          'services'
        )
      );
    case '/contact':
      return (
        title('Contact', 'Let’s talk.') +
        `<div class="columns"><div><p class="lead">What are you working on?</p><p>${email}</p><p class="socials">${social}</p>${link('/contact/meeting', 'Book a meeting', 'plain')}</div>${form('contact', nameEmail + message, live ? 'Send message' : 'Preview message', live)}</div>` +
        section(
          'Guestbook',
          '<p>Just passing through? Leave a note on the wall.</p>' +
            link('/guestbook', 'Open guestbook')
        )
      );
    case '/contact/meeting':
      return (
        title('Contact / Jakarta time', 'Book a call.') +
        bookingPage(config) +
        '<noscript><p>Enable JavaScript to see available times or email me at ' +
        email +
        '.</p></noscript>'
      );
    case '/publications':
      return (
        title('Writing / Technical notes', 'Publications.') +
        article +
        '<p>Creative coding · Field notes</p>' +
        elsewhere
      );
    case '/publications/ink-knot':
      return (
        title('Creative coding', 'Drawing a knot with triangles.') +
        '<article><p>Follow a loop through space with the tip of a pencil. Now replace that point with a ring. Each time you move forward, connect the new ring to the last one with triangles.</p><h2>Why leave the edges visible?</h2><p>The edges show where the surface turns. In the playground, each ring has eight sides. Flat shading lets you see those eight planes turn as you drag the knot.</p>' +
        link('/playground/knot', 'Rotate the knot') +
        '</article>'
      );
    case '/guestbook':
      return (
        title('Visitor wall', 'Guestbook.') +
        (signed && (!live || config.guestbookReady)
          ? form('note', message, live ? 'Post note' : 'Add local note', live) +
            '<button id="logout">Sign out</button>'
          : live && !config.guestbookReady
            ? '<p>Sign-in is unavailable. You can still read the guestbook.</p>'
            : (live ? '' : preview) + link('/auth/sign-in', 'Sign in to write')) +
        '<div id="notes" aria-live="polite">' +
        (live
          ? '<noscript><p>Enable JavaScript to read the guestbook.</p></noscript>'
          : notes.length
            ? ''
            : '<p>No local notes yet.</p>') +
        '</div>'
      );
    case '/auth/sign-in':
      return (
        title('Guestbook', 'Sign in.') +
        (live
          ? config.guestbookReady
            ? '<a class="btn" href="/api/auth/guestbook-start">Sign in to write ↗</a>'
            : '<p>Sign-in is unavailable.</p>'
          : preview +
            '<p>Try a simulated guestbook session. No credentials required.</p><button class="btn" id="login">Continue as demo guest</button>' +
            link('/auth/error', 'Preview failed sign-in', 'plain'))
      );
    case '/auth/error':
      return (
        title(live ? 'Guestbook' : 'Sign-in preview', 'Session expired.') +
        '<p>Your note hasn’t been sent.</p>' +
        link('/auth/sign-in', 'Try again')
      );
    case '/chat':
      return (
        title('Portfolio assistant', 'Ask Naufal.') +
        assistantPage(config) +
        '<noscript><p>Enable JavaScript to chat or email me at ' +
        email +
        '.</p></noscript>'
      );
    case '/cv':
      return (
        title('Curriculum vitae', 'CV.') +
        cv +
        '<button class="btn" id="download">Download CV (.txt) ↓</button>'
      );
  }
  const experiment = experiments.find(([slug]) => path === '/playground/' + slug);
  if (!experiment) return missing;
  const [slug, name, type] = experiment;
  return (
    title(type, name) +
    (slug === 'knot'
      ? scene()
      : slug === 'report'
        ? form(
            'draft',
            '<label>One thing you worked on<input required maxlength="160"></label>',
            'Preview template draft'
          )
        : `<div class="demo ${slug}"><label>${slug === 'dots' ? 'Dot spacing' : 'Signal strength'}<input type="range" value="50"></label><output>50%</output></div>`) +
    link('/playground', 'All experiments', 'plain')
  );
}
