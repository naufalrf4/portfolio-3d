import { owner } from '../../shared/catalog.js';
import { snapshot } from './portfolio-snapshot.js';
import { awardSlides } from './achievements.js';
import { publications, publicationLabel } from './editorial.js';
import { career } from './profile.js';
import { featured } from './projects.js';
import { escape, string } from './reader-elements.js';

// Use the same ordering and visibility rules as the destination readers.
function highlight(route, data) {
  switch (route) {
    case '/about': {
      const job = career(data, 'Work')[0];
      if (job) return [job.title, [job.organization, job.period].filter(Boolean).join(' · ')];
      break;
    }
    case '/blogs': {
      const article = publications(data.blogs)[0];
      if (article) return [article.title, publicationLabel(article)];
      break;
    }
    case '/achievements': {
      const award = awardSlides(data.achievements)[0];
      if (award) return [award.title, award.sub];
      break;
    }
  }
}

function entry(route, label, data, path = route) {
  const row = highlight(route, data);
  return `<a class="index-item" href="#${path}" data-index="${route}"${row ? '' : ' hidden'}>
    <small>${label}</small>
    <div><strong>${escape(row?.[0])}</strong><span>${escape(row?.[1])}</span></div>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-7 7 7-7 7"/></svg>
  </a>`;
}

export function overviewPage() {
  return `<div class="eyebrow" data-name>${owner}</div><h1>Portfolio.</h1>
    <p class="index-intro">${escape(snapshot.about.shortBio)}</p>
    ${featured()}
    <a class="plain all-projects" href="#/projects">All projects</a>
    <section class="index-recent">
      <h2>Recent highlights</h2>
      ${entry('/about', 'Experience', snapshot.about)}
      ${entry('/achievements', 'Award', snapshot.achievements)}
      ${entry('/blogs', 'Article', snapshot.blogs, '/publications')}
    </section>
    <div class="index-actions">
      <a class="btn" href="#/playground">Play the arcade</a>
      <a class="plain" href="#/services">Work with me</a>
    </div>`;
}

export function updateOverview(main, route, data) {
  if (route === '/about') {
    main.querySelector('[data-name]').textContent = string(data.fullName) || owner;
    main.querySelector('.index-intro').textContent =
      string(data.shortBio) || snapshot.about.shortBio;
  }
  const row = highlight(route, data);
  const link = main.querySelector('[data-index="' + route + '"]');
  link.hidden = !row;
  if (row) {
    link.querySelector('strong').textContent = row[0];
    link.querySelector('span').textContent = row[1];
  }
}
