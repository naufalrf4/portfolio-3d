import { achievementsPage, achievementsPreview } from './achievements.js';
import { arcadeMarkup } from '../play/arcade.js';
import { savedPublications } from './editorial.js';
import { historySection, toolkit } from './profile.js';
import { snapshot } from './portfolio-snapshot.js';
import { escape } from './reader-elements.js';
import { owner } from '../../shared/catalog.js';
import { serviceExample } from './reader-art.js';
import { cvMarkup } from '../cv/viewer.js';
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
export const link = (path, name, style = 'btn') =>
  `<a class="${style}" href="${path.startsWith('/') ? '#' : ''}${path}">${name} <span aria-hidden="true">↗</span></a>`;
const title = (label, name) => `<div class="eyebrow">${label}</div><h1>${name}</h1>`;
const section = (name, body, id) =>
  `<section${id ? ` id="${id}"` : ''}><h2>${name}</h2>${body}</section>`;
const service = (name, text, stack, category, index) =>
  `<section class="ra-service"><h2>${name}</h2><p>${text}<span class="service-stack">${stack}</span></p>${link('/projects?focus=' + category, category + ' projects', 'plain')}${serviceExample(index)}</section>`;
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
const elsewhere = section(
  'Elsewhere',
  `<div id="article-list">${savedPublications}</div>`,
  'elsewhere'
);
const intro = 'I’m Naufal Rizqullah Firdaus, a product and creative engineer based in Indonesia.';
const story = section(
  'My journey',
  `<p>From a hardware engineering internship to product engineering, I’ve worked on both sides of the screen.</p>${link('/about', 'About me', 'plain')}`
);
const contact = section('Let’s build something.', link('/contact', 'Get in touch'));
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

function aboutPage() {
  const profile = snapshot.about;
  return `<div class="profile-mast">
      <div>
        <div class="eyebrow">About me</div>
        <h1>Hi, I’m Naufal.</h1>
        <p data-full-name>${owner}</p>
        <p data-location>${escape(profile.location)}</p>
      </div>
      <figure><div><img src="${asset('portrait.webp')}" width="512" height="512" alt="Naufal Rizqullah Firdaus" data-portrait></div><figcaption>~/nau</figcaption></figure>
    </div>
    <p class="profile-intro" data-intro>${escape(profile.shortBio)}</p>
    <div class="profile-actions">${link('/cv', 'Read my CV')}${link('/contact', 'Get in touch', 'plain')}<span hidden data-availability>Available for work</span></div>
    <details class="profile-story"><summary>How I work</summary>
      <p data-story>${escape(profile.bio)}</p>
      <p>I start with the person holding the device. What do they need to see, change or trust?</p>
      <p class="profile-roles">${profile.roles.map(escape).join(' · ')}</p>
    </details>
    ${achievementsPreview()}
    ${section('My journey', ['Work', 'Education', 'Organizational', 'Certification'].map((type) => historySection(type)).join(''), 'journey')}
    ${expertise()}
    <details class="profile-story"><summary>Tools and languages</summary>${toolkit()}</details>
    ${section('Work with me', link('/services', 'Services') + link('/contact/meeting', 'Book a call', 'plain'), 'services')}`;
}

export function page(path, config = {}) {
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
          'I build web apps from interface to deployment. System integration work connects your existing APIs, databases and cloud services.',
          'Next.js · Laravel · PostgreSQL · AWS',
          'Web',
          0
        ) +
        service(
          'Hardware & IoT',
          'I connect sensors and devices to dashboards, from measuring power use on an ESP32 to controlling the camera and printer in a photo booth.',
          'ESP32 · MQTT · Telemetry',
          'Hardware',
          1
        ) +
        service(
          'AI & automation',
          'I turn recurring reports into workflows your team can review. For search and support, I connect an assistant to documents it can cite.',
          'n8n · Python · RAG · pgvector',
          'AI',
          2
        ) +
        section(
          'Speaking & mentoring',
          '<dl class="profile-toolkit"><div><dt>Speaking</dt><dd>Talks on building web products, connected devices and practical AI tools.</dd></div><div><dt>Mentoring</dt><dd>Bring your prototype or code. We can work through a design decision or debug a specific issue together.</dd></div></dl>' +
            link('/contact/meeting', 'Book a call') +
            link('/contact', 'Send a brief', 'plain')
        )
      );
    case '/overview':
      return `<h1>Field notes.</h1><div><p class="lead">${intro} I build software, wire up hardware and explore AI workflows.</p>${expertise()}${section('Featured projects', list(work.slice(0, 2), 'projects'))}${section('Engineering interests', '<p>How does a noisy sensor become a useful signal? When should an AI draft wait for a human decision? Those are the questions I like prototyping.</p>')}${story}${link('/playground', 'Play at the studio computer', 'plain')}${contact}</div>`;
    case '/projects':
      return title('Selected projects', 'Work.') + achievementsPreview() + archive();
    case '/achievements':
      return achievementsPage();
    case '/playground':
      return arcadeMarkup();
    case '/about':
      return aboutPage();
    case '/contact':
      return (
        title('Contact', 'Let’s talk.') +
        `<div class="columns"><div><p class="lead">What are you working on?</p><p>${email}</p><p class="socials">${social}</p>${link('/contact/meeting', 'Book a meeting', 'plain')}</div>${form('contact', nameEmail + message, live ? 'Send message' : 'Preview message', live)}</div>` +
        section(
          'Guestbook',
          '<p>Read what visitors shared and leave a note on my wall.</p>' +
            link('/guestbook', 'Read guestbook')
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
      return title('Writing / Technical notes', 'Publications.') + elsewhere;
    case '/guestbook':
      return (
        title('Visitor wall', 'Guestbook.') +
        '<div id="write-note"></div>' +
        '<div id="notes" aria-label="Visitor notes" role="region"><noscript><p>Enable JavaScript to read the guestbook.</p></noscript></div>'
      );
    case '/auth/sign-in':
    case '/auth/error':
      return (
        title('Visitor wall', 'Guestbook.') +
        (path === '/auth/error'
          ? '<p>Sign-in didn’t finish. Return to the wall to try again.</p>'
          : '<p>Sign in from the wall to add a public note. Anyone can read the guestbook.</p>') +
        link('/guestbook', 'Open guestbook')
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
      return cvMarkup();
  }
  return missing;
}
