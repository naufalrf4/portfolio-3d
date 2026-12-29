import { achievementsPage } from './achievements.js';
import { arcadeMarkup } from '../play/arcade.js';
import { savedPublications } from './editorial.js';
import { aboutPage, servicesPage } from './profile-pages.js';
import { overviewPage } from './overview.js';
import { cvMarkup } from '../cv/viewer.js';
import { projectPath } from './project-reader.js';
import { socialPage } from '../social/reader.js';
import { archive, caseStudy } from './projects.js';
import { assistantPage, bookingPage } from '../forms/interactions.js';

const link = (path, name, style = 'btn') => `<a class="${style}" href="#${path}">${name}</a>`;
const title = (label, name) => `<div class="eyebrow">${label}</div><h1>${name}</h1>`;
const email = '<a href="mailto:contact@naufalrf.net">contact@naufalrf.net</a>';
const social =
  '<a href="https://github.com/naufalrf4">GitHub</a> · <a href="https://linkedin.com/in/naufalrf">LinkedIn</a>';

function contactPage(live) {
  return `${title('Contact', 'Let’s talk.')}
    <div class="columns">
      <div>
        <p class="lead">What are you working on?</p>
        <p>${email}</p><p class="socials">${social}</p>
        ${link('/contact/meeting', 'Book a call', 'plain')}
      </div>
      <form id="contact" method="post">
        ${live ? '' : '<small class="demo-label">Local demo · No data sent</small>'}
        <label>Name<input name="name" required maxlength="100" autocomplete="name"></label>
        <label>Email<input name="email" type="email" required maxlength="255" autocomplete="email"></label>
        <label>Message<textarea name="message" required maxlength="500" rows="4"></textarea></label>
        <button class="btn" type="submit">${live ? 'Send message' : 'Preview message'}</button>
        <output aria-live="polite"></output>
      </form>
      <noscript><p>Enable JavaScript to use this form.</p></noscript>
    </div>
    <section><h2>Guestbook</h2>
      <p>Read what visitors shared and leave a note on my wall.</p>
      ${link('/guestbook', 'Read guestbook')}
    </section>`;
}

export function page(path, config = {}) {
  if (path === '/links' || path === '/ngl') return socialPage(path, config);
  const missing = title('404 / Missing page', 'Off the map.') + link('/', 'Back home');
  if (projectPath.test(path)) {
    const local = caseStudy(path.slice('/projects/'.length));
    if (local) return local;
    if (!config.reads) return missing;
    return (
      title('Work', 'Project overview.') +
      '<p role="status">Loading project details…</p>' +
      link('/projects', 'All work', 'plain')
    );
  }
  switch (path) {
    case '/services':
      return servicesPage();
    case '/overview':
      return overviewPage();
    case '/projects':
      return title('Selected projects', 'Work.') + archive();
    case '/achievements':
      return achievementsPage();
    case '/playground':
      return arcadeMarkup();
    case '/about':
      return aboutPage();
    case '/contact':
      return contactPage(config.live);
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
        title('Writing, research &amp; press', 'Articles.') +
        '<div id="article-list">' +
        savedPublications +
        '</div>' +
        '<a class="plain article-feed" href="/rss.xml">Subscribe via RSS</a>'
      );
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
