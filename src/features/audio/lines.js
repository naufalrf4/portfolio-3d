// English captions and filenames come from the same voice takes for all six pilots.
export const greetings = [
  'Hey, welcome to Neon Heights. I’ll be your pilot.',
  'Byte here. Ready to run Photon Bay?',
  'Fuse here! Let’s fire up the Foundry.',
  'Relay online. Welcome to the Switchyard.',
  'I’m Echo. Listen to the forest waking up.',
  'Hey, it’s Prism. Let’s light up the islands!',
];

export const briefings = {
  '/': { clip: 'studio', text: 'Back in the studio. The laptop opens a world of its own.' },
  '/about': {
    clip: 'about',
    text: 'About. Follow Naufal’s timeline of projects, study, and work.',
  },
  '/services': {
    clip: 'services',
    text: 'Services. See where Naufal can help with your next build.',
  },
  '/guestbook': {
    clip: 'guestbook',
    text: 'Guestbook. Read the wall, or sign in to leave Naufal a note.',
  },
  '/projects': { clip: 'work', text: 'Work. Pick a project to see how it was built.' },
  '/contact': { clip: 'contact', text: 'Contact. Send Naufal a message from this rooftop.' },
  '/contact/meeting': {
    clip: 'meeting',
    text: 'Book a call. Check the calendar for an open time.',
  },
  '/chat': {
    clip: 'assistant',
    text: 'The assistant. Ask about a project, a skill, or a collaboration.',
  },
  '/achievements': {
    clip: 'achievements',
    text: 'Achievements. Browse the competition photos and see what Naufal built.',
  },
  '/publications': {
    clip: 'publications',
    text: 'Publications. Explore articles and technical field notes.',
  },
  '/cv': {
    clip: 'cv',
    text: 'Here’s Naufal’s résumé. Use the arrows to turn the page, or zoom in for a closer look.',
  },
  '/links': { clip: 'links', text: 'The link hub. Find Naufal’s profiles and other sites.' },
  '/ngl': { clip: 'ngl', text: 'Anonymous messages. Leave a private note without your name.' },
  '/computer': {
    clip: 'computer',
    text: 'Welcome to the arcade. Pick a game, explore publications, or talk to the assistant.',
  },
};

export const voicePath = (pilot, clip) =>
  'audio/voice/' + pilot.name.toLowerCase() + '/' + clip + '.mp3';
