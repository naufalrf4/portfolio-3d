import { asset } from '../../shared/assets.js';
// Local public covers and summaries keep the archive readable during an Admin outage.
export const work = [
  [
    'digistar-club',
    'Digistar Club',
    'Web',
    'Students can pitch an idea in Indonesian or English and invite other Digistar Club members to help build it.',
    'Astro · Tailwind CSS · Cloudflare',
  ],
  [
    'monevhub',
    'MonevHub',
    'Web',
    'Tell MonevHub what happened at your internship today. It drafts a MagangHub report for you to review.',
    'Next.js · React · Tailwind CSS · PostgreSQL · Playwright · Telegram',
  ],
  [
    'aira-camp',
    'Digicamp by AIRA',
    'Web',
    'The DigiCamp program pairs an AI agent workshop with a gallery of projects made using AIRA.',
    'Astro · Tailwind CSS · Cloudflare · Python',
  ],
  [
    'photobon-id-web-cloud-platform',
    'Photobon.id - Web & Cloud Platform',
    'Web',
    'Rental and sales operations for Photobon’s receipt photo booths in Bali, Bandung and Greater Jakarta.',
    'Next.js · React · PostgreSQL · Cloud Storage',
  ],
  [
    'massi-id',
    'MASSI.id',
    'Web',
    'Illustrated registration and event information in two languages for a symposium on sago research.',
    'Laravel · Inertia.js · React · Tailwind CSS',
  ],
  [
    'siap-impact-sakina',
    'Siap Impact SAKINA',
    'Web',
    'Participants register online and organizers manage enrollment in one place.',
    'Laravel · React · Tailwind CSS · MySQL',
  ],
  [
    'indonesia-human-development-center',
    'Indonesia Human Development Center',
    'Web',
    'A responsive guide to the center’s development and consulting programs.',
    'React · Tailwind CSS',
  ],
  [
    'simonair-4-web-dashboard',
    'SIMONAIR 4.0 - Web Dashboard',
    'Web',
    'A mobile view of aquarium readings for fish farmers monitoring water quality.',
    'React · Tailwind CSS · MQTT',
  ],
  [
    'lease-asset-management',
    'Lease & Asset Management',
    'Web',
    'A record of lease periods and locations for bank branches and ATMs.',
    'Laravel · MySQL',
  ],
  [
    'hris-kpi-management',
    'HRIS: KPI Management',
    'Web',
    'A place for HR teams to follow employee goals through the review cycle.',
    'Next.js · Tailwind CSS · PostgreSQL',
  ],
  [
    'islamicverse',
    'IslamicVerse',
    'Web',
    'A static site that answers questions about Islam through an AI chat proxy.',
    '',
  ],
  [
    'designlabs',
    'Designlabs',
    'Web',
    'Compare 15 visual systems by switching the style of the same app screens.',
    'React · Vite · Tailwind CSS',
  ],
  [
    'simonair-4-hardware-sensors',
    'SIMONAIR 4.0 - Hardware & Sensors',
    'Hardware',
    'A Raspberry Pi reads pH and dissolved solids, then publishes the measurements over MQTT.',
    'Raspberry Pi 4 · MQTT · pH Sensor · TDS Sensor',
  ],
  [
    'brieff-website',
    'BRIEFF Website (5.0–7.0)',
    'Web',
    'Three editions of the Bogor Independent Film Festival site. My role grew from staff to IT lead.',
    'Laravel · MySQL',
  ],
  [
    'agridation-2024',
    'Agridation 2024',
    'Web',
    'The calendar and competition site for an agriculture event.',
    'Laravel · MySQL',
  ],
  [
    'prima-micro-learning-assistant',
    'PRIMA',
    'Web',
    'Give PRIMA a company document and it suggests a learning plan tailored to the reader.',
    'React Native · Expo · FastAPI · Azure OpenAI',
  ],
  [
    'thesis-final-project-showcase',
    'Thesis Final Project - Interactive Showcase',
    'Web',
    'A pixel art exploration of my thesis, built for the run-up to my defense.',
    'Next.js · Tailwind CSS',
  ],
  [
    'photobon-kiosk-app',
    'Photobon.id - Desktop Kiosk App',
    'Desktop',
    'The app that runs each Photobon booth, controls its hardware and syncs sessions with the cloud.',
    'Rust · Tauri · React',
  ],
  [
    'photobon-id-hardware-device',
    'Photobon.id - Hardware Device',
    'Hardware',
    'A camera and a thermal printer come together in a receipt photo booth for events.',
    'Embedded Hardware · Camera Module · Thermal Printer Integration',
  ],
  [
    'veilproxy',
    'veilproxy',
    'Desktop',
    'A local proxy removes personal details from prompts before they reach an AI provider.',
    'Go · SQLite',
  ],
  [
    'semapor',
    'SEMAPOR',
    'Web',
    'Residents report public issues and city staff follow each case through resolution.',
    'Laravel · MySQL',
  ],
  [
    'gdgoc-ipb-university',
    'GDGoC IPB University',
    'Web',
    'Applications for the core team, mentors and members of IPB’s student developer community.',
    'Next.js · Tailwind CSS · Supabase',
  ],
  [
    'elsa-iot-web-dashboard',
    'ELSA IoT - Web Dashboard',
    'Web',
    'A Firebase dashboard for checking water quality from a distance.',
    'Next.js · Tailwind CSS · Firebase',
  ],
  [
    'elsa-iot-hardware-sensors',
    'ELSA IoT - Hardware & Sensors',
    'Hardware',
    'An ESP32-S3 sends readings to Firebase for a smaller water monitoring setup.',
    'Firebase · ESP32-S3',
  ],
  [
    'visitor-management-system',
    'Visitor Management System',
    'Web',
    'Workplace check-in using face recognition and NFC badges.',
    'React · Tailwind CSS · PostgreSQL',
  ],
];

const featureNotes = {
  'digistar-club': [
    'From pitch to team',
    'Each submission has two paths. A student can share the idea alone or take part in building it. The showcase includes DigiVision, a tool for reviewing posters before publication.',
    'https://digistar.club/',
  ],
  monevhub: [
    'Who approves the report?',
    'The intern makes the final call. They can adjust the tone, detail and technical vocabulary, review each draft, then track the reporting calendar. Telegram handles reminders.',
  ],
  'aira-camp': [
    'Three ways to start',
    'The workshop invites participants to build a website, automate reminders or experiment with their own idea. A chat preview shows the Telegram bot in action before visitors browse the gallery.',
    'https://aira-camp.digistar.club/',
  ],
};
const infra = new Set([
  'photobon-id-web-cloud-platform',
  'photobon-kiosk-app',
  'veilproxy',
  'elsa-iot-web-dashboard',
  'simonair-4-web-dashboard',
]);
const creative = new Set([
  'designlabs',
  'thesis-final-project-showcase',
  'massi-id',
  'brieff-website',
]);
const ai = new Set([
  'aira-camp',
  'monevhub',
  'islamicverse',
  'prima-micro-learning-assistant',
  'veilproxy',
  'visitor-management-system',
]);
const art = (slug, name) =>
  `<img src="${asset('work/' + slug + '.webp')}" width="960" height="540" alt="${name} project cover">`;
export function featured() {
  return `<section class="featured" aria-label="Featured projects">
    <div class="shelf"><small>Featured</small><span aria-live="polite">01 / 03</span>
    <button aria-label="Previous project" data-slide="-1">←</button><button aria-label="Next project" data-slide="1">→</button></div>
    ${work
      .slice(0, 3)
      .map(
        ([slug, name, type, description], i) =>
          `<a class="feature" data-slug="${slug}" href="#/projects/${slug}" ${i ? 'hidden' : ''}>
      <div><small>${type} / 0${i + 1}</small><h2>${name} <span aria-hidden="true">→</span></h2><p>${description}</p></div>
      ${art(slug, name)}</a>`
      )
      .join('')}
    </section>`;
}

export function archive() {
  return `${featured()}
    <h2>Project archive</h2>
    <div class="filters" role="group" aria-label="Filter projects">
    ${['All', 'Web', 'Hardware', 'Desktop', 'Infra', 'AI', 'Creative'].map((type, i) => `<button data-filter="${type}" aria-pressed="${!i}">${type}</button>`).join('')}</div>
    <small class="count" role="status">${work.length} projects</small>
    <div class="archive">${work
      .map(
        ([slug, name, type, description], i) =>
          `<a class="project-tile" href="#/projects/${slug}" data-type="${type}" data-slug="${slug}">
            <figure><img src="${asset('work/' + slug + '.webp')}" loading="lazy" decoding="async" width="960" height="540" alt=""></figure>
            <div class="tile-meta"><small>${String(i + 1).padStart(2, '0')}</small><small>${type}</small><span aria-hidden="true">→</span></div>
            <h3>${name}</h3><p>${description}</p></a>`
      )
      .join('')}</div>`;
}
export function caseStudy(slug) {
  const project = work.find((item) => item[0] === slug);
  if (!project) return;
  const [, name, type, description, tech] = project;
  const [subtitle, context, demo] = featureNotes[slug] || [];
  return `<div class="eyebrow">Work / ${type}</div><h1>${name}</h1>
   <article><p class="lead">${description}</p>
    <figure class="cover">${art(slug, name)}</figure>
    ${context ? `<h2>${subtitle}</h2><p>${context}</p>` : ''}
    ${tech ? `<h2>Technology</h2><p>${tech}</p>` : ''}
    ${demo ? `<a class="btn" href="${demo}">Live site →</a>` : ''}
    <a class="plain" href="https://naufalrf.net/projects/${slug}">Read full project →</a>
    <a href="#/projects" class="plain">← All work</a>
   </article>`;
}
const tags = new Map([
  ['AI', ai],
  ['Infra', infra],
  ['Creative', creative],
]);
export function matchesProject({ type, slug }, filter) {
  return filter === 'All' || filter === type || tags.get(filter)?.has(slug) === true;
}
export function filterProjects(root, type) {
  let count = 0;
  for (const btn of root.querySelectorAll('[data-filter]'))
    btn.setAttribute('aria-pressed', String(type === btn.dataset.filter));
  for (const row of root.querySelectorAll('.archive a')) {
    const visible = matchesProject(row.dataset, type);
    row.hidden = !visible;
    if (visible) count++;
  }
  root.querySelector('.count').textContent = count === 1 ? '1 project' : count + ' projects';
}
export function slide(root, direction) {
  const items = [...root.querySelectorAll('.feature')];
  if (!items.length) return;
  const active =
    (items.findIndex((item) => !item.hidden) + items.length + direction) % items.length;
  items.forEach((item, i) => (item.hidden = i !== active));
  root.querySelector('.shelf span').textContent =
    String(active + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
}
