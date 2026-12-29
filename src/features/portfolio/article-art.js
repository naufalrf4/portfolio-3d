// Keep publisher artwork and tracking pixels off the page. Unknown subjects
// use the open book. CMS text never enters an SVG attribute or path.
const covers = [
  [
    /aquarium|fish|\bikan\b|akuarium/i,
    'aqua',
    `<path d="M0 61q14-9 30 0t30 0 30 0 30 0v24H0Z" fill="#72fff3"/>
    <g transform="rotate(-11 60 42)"><path d="M37 42 15 27v31Z" fill="#ff4c4b"/>
    <path d="M31 42c8-34 50-38 65 1-18 35-55 32-65-1Z" fill="#fff3db"/>
    <path d="M49 20q-11 21 0 43m14-46q-13 26-1 49m9-30q-4 12 4 18"/>
    <circle cx="81" cy="39" r="3" fill="#0e0b20"/></g>
    <circle cx="100" cy="29" r="4" fill="#fff3db"/><circle cx="106" cy="15" r="6" fill="#72fff3"/>`,
  ],
  [
    /mqtt|\bhttp\b|protocol|protokol/i,
    'radio',
    `<path d="M16 58h88M29 68h62" stroke="#fff3db"/>
    <path d="m38 79 22-53 22 53-35-20h26Z" fill="#fff3db"/>
    <path d="M42 16q-15 12 0 25m36 0q15-13 0-25M34 7q-27 21 0 43m52 0q27-22 0-43" stroke="#0e0b20" stroke-width="5"/>
    <circle cx="60" cy="27" r="9" fill="#ff4c4b"/>`,
  ],
  [
    /sensor|oxygen|oksigen|calibration|kalibrasi/i,
    'probe',
    `<path d="M0 46q15-8 30 0t30 0 30 0 30 0v39H0Z" fill="#72fff3"/>
    <g transform="rotate(24 54 42)">
    <path d="M54 20V-4M44 35h20v25q-10 15-20 0Z" fill="#fff3db"/>
    <path d="M39 11h30v27H39Z" fill="#ff4c4b"/><path d="M48 19h12m-12 9h12m-14 24h16"/>
    </g><circle cx="83" cy="57" r="7" fill="#fff3db"/><circle cx="94" cy="30" r="9" fill="#fff3db"/>
    <circle cx="27" cy="28" r="4" fill="#fff3db"/>`,
  ],
  [
    /university|campus|kampus|prodi|education|pendidikan/i,
    'study',
    `<path d="m29 37 3 22q22 16 54 0l3-22" fill="#c6adff"/>
    <path d="M9 31 62 11l50 20-51 20Z" fill="#fff3db"/>
    <path d="M61 31 96 40v25"/><path d="m90 73 6-17 6 17Z" fill="#ff4c4b"/>
    <path d="M15 64h9M8 74h34" stroke="#fff3db"/>`,
  ],
];
const book = `<path d="M12 21q23-10 48 4 21-15 48-5v49q-30-8-48 4-23-11-48-4Z" fill="#fff3db"/>
  <path d="M60 25v47M24 34l22 2m-22 9 22 2m-22 9 15 2M73 56l22-3"/>
  <path d="M73 34l22-3v12l-22 2Z" fill="#ff4c4b"/>`;

export function articleArt(title) {
  const [, theme, drawing] = covers.find(([subject]) => subject.test(title)) || [
    null,
    'book',
    book,
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" class="article-art ${theme}" viewBox="0 0 120 84" width="360" height="252" aria-hidden="true" focusable="false">
    <g fill="none" stroke="#0e0b20" stroke-width="3.25" stroke-linecap="round" stroke-linejoin="round">${drawing}</g>
  </svg>`;
}
