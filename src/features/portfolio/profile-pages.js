import { asset } from '../../shared/assets.js';
import { owner } from '../../shared/catalog.js';
import { achievementsPreview } from './achievements.js';
import { snapshot } from './portfolio-snapshot.js';
import { historySection, profileIcon, toolkit } from './profile.js';
import { serviceExample } from './reader-art.js';
import { escape } from './reader-elements.js';
import { services } from './services.js';

const disciplines = [
  [
    'Software engineering',
    'I build the forms people use, the API that checks what they enter and the database that keeps it. I test the whole path, including what happens when a request fails.',
    [
      ['Frontend', 'React'],
      ['Backend', 'Node.js'],
      ['Database', 'PostgreSQL'],
    ],
  ],
  [
    'Hardware & IoT',
    'I calibrate sensors, write firmware for the ESP32 and check that the numbers on the dashboard match what the device measured.',
    [
      ['IoT & Hardware', 'ESP32'],
      ['Radio', 'MQTT'],
      ['Frontend', 'Dashboard'],
    ],
  ],
  [
    'Infrastructure',
    'I package services with Docker, set up their networks and check that each release starts up and serves a real request.',
    [
      ['Backend', 'Container'],
      ['DevOps & Cloud', 'Deploy'],
      ['Testing & Automation', 'Verify'],
    ],
  ],
  [
    'AI & automation',
    'I connect assistants to source documents and build workflows that pause for a person to review a draft before anything gets sent.',
    [
      ['Database', 'Sources'],
      ['Agentic AI', 'AI draft'],
      ['Testing & Automation', 'Review'],
    ],
  ],
  [
    'Creative coding',
    'In this city I use Three.js to turn touch and keyboard input into movement. On slower devices, I reduce the scene detail to keep the controls responsive.',
    [
      ['Controls', 'Input'],
      ['Camera', 'Camera'],
      ['Frontend', 'Frame'],
    ],
  ],
];

function expertise() {
  return `<section class="profile-expertise">
    <h2>Technical expertise</h2>
    ${disciplines
      .map(
        ([name, text, steps], index) => `<details name="discipline"${index ? '' : ' open'}>
          <summary data-skill="${index}"><span aria-hidden="true">0${index + 1}</span>${name}</summary>
          <div>
            <p>${text}</p>
            <ol aria-label="Example workflow">${steps.map(([icon, step]) => `<li>${profileIcon(icon)}${step}</li>`).join('')}</ol>
          </div>
        </details>`
      )
      .join('')}
  </section>`;
}

function contact(about = false) {
  return `<section class="profile-contact"${about ? ' id="services"' : ''}>
    <h2>${about ? 'Work with me' : 'Get in touch'}</h2>
    <p>${
      about
        ? 'I take on freelance engineering work, give talks and mentor students. See how I can help or pick a time to talk.'
        : 'Tell me who it’s for, what you need and when. For a talk or workshop, include the audience and format.'
    }</p>
    <div>
      ${
        about
          ? `<a class="btn" href="#/services">${profileIcon('Services')}Explore services</a>`
          : `<a class="btn" href="#/contact">${profileIcon('Mail')}Send a brief</a>`
      }
      <a class="plain" href="#/contact/meeting">${profileIcon('Calendar')}Book a call</a>
    </div>
  </section>`;
}

export function aboutPage() {
  const profile = snapshot.about;
  return `<div class="profile-mast">
      <div>
        <div class="eyebrow">About me</div>
        <h1>Hi, I’m Naufal.</h1>
        <p data-full-name>${owner}</p>
        <p data-location>${escape(profile.location)}</p>
      </div>
      <figure><div><img src="${asset('portrait.webp')}" width="512" height="512" alt="${owner}" data-portrait></div><figcaption>~/nau</figcaption></figure>
    </div>
    <p class="profile-intro" data-intro>${escape(profile.shortBio)}</p>
    <div class="profile-actions">
      <a class="btn" href="#/cv">Read my CV</a>
      <a class="plain" href="#/contact">Get in touch</a>
      <span hidden data-availability>Available for work</span>
    </div>
    <details class="profile-story"><summary>How I work</summary>
      <p data-story>${escape(profile.bio)}</p>
      <p class="profile-roles">${profile.roles.map(escape).join(' · ')}</p>
    </details>
    ${achievementsPreview()}
    <section id="journey"><h2>My journey</h2>
      ${['Work', 'Education', 'Organizational', 'Certification'].map(historySection).join('')}
    </section>
    ${expertise()}
    <section class="profile-tools"><h2>Tools and languages</h2>${toolkit()}</section>
    ${contact(true)}`;
}

function serviceSection({ title, description, formats }, index) {
  const body = formats
    ? formats
        .map((format) => `<h3>${escape(format.title)}</h3><p>${escape(format.description)}</p>`)
        .join('')
    : `<p>${escape(description)}</p>`;
  return `<section class="ra-service">
    <h2>${escape(title)}</h2>
    ${serviceExample(index)}
    <div>${body}</div>
  </section>`;
}

export function servicesPage() {
  return `<div class="eyebrow">Work with me</div><h1>Services.</h1>
    <p class="service-intro">I can help you build a product, connect it to hardware or automate a task your team does by hand.</p>
    ${services.map(serviceSection).join('')}
    ${contact()}`;
}
