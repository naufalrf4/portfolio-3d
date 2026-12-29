import { asset } from '../../shared/assets.js';
import { stops } from '../../shared/paths.js';

// Spot drawings share the studio's two-colour registration marks. All paths
// and asset names come from this module or the local portfolio snapshot.
const paper = '#fff3db',
  ink = '#0e0b20',
  red = '#ff4c4b',
  cyan = '#72fff3',
  lilac = '#c6adff';
const paths = (d, fill = 'none', stroke = ink, width = 5) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const dot = (x, y, r, fill = paper, stroke = ink, width = 4) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
// An isolated SVG on the rooftop has no reader CSS. The alternate
// illustration stays hidden until the reader toggles its pressed state.
const group = (name, body) =>
  `<g class="ra-${name}"${name === 'reply' ? ' opacity="0"' : ''}>${body}</g>`;
const type = (x, y, size, text, color = ink) =>
  `<text x="${x}" y="${y}" fill="${color}" stroke="none" font-family="monospace" font-size="${size}" font-weight="900" letter-spacing="-1">${text}</text>`;
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const lines = paths('M21 86 54 94M42 57 63 79M219 37 242 17M227 54 270 40', 'none', paper, 6);
const spark = (x, y, size) =>
  `<g transform="translate(${x} ${y}) scale(${size})">${paths('M0 -21 5 -5 20 0 5 5 0 23 -5 5 -20 0 -5 -5Z', paper, ink, 3)}</g>`;
const sheet = (
  body
) => `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" viewBox="0 0 300 216" stroke-linejoin="round" stroke-linecap="round">
  <defs><pattern id="ra-print" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="2" cy="2" r="1.65" fill="${ink}"/></pattern></defs>
  ${paths('M3 153 62 114 26 123 98 68 93 43 155 62 235 12 214 49 295 56 226 93 292 107 234 125 272 135 173 176 135 205 130 182 19 194 65 162Z', '#6944b5', 'none')}
  ${paths('M34 140 118 65 237 40 285 102 154 190 40 182Z', 'url(#ra-print)', 'none')}
  ${paths('M11 165 85 145M210 171 263 159M233 182 250 178', 'none', cyan, 3)}
  ${group('object', body)}${spark(44, 145, 0.64)}${spark(254, 69, 0.85)}
</svg>`;

// Illustration toggles are independent of the page controls.
function profileNotebook() {
  const cover =
    paths('M92 22H218L232 35V183L219 196H74V38Z', red) +
    paths('M76 22H204L216 36V179H76Z', paper) +
    paths('M86 22H115V179H86Z', lilac, 'none') +
    repeat(
      7,
      (i) =>
        paths(`M64 ${39 + 21 * i}h27`, 'none', ink, 10) +
        paths(`M64 ${37 + 21 * i}h24`, 'none', cyan, 4)
    ) +
    paths('M127 47H196M127 63H181M127 79H197M127 95H162', 'none', ink, 5) +
    paths('M126 140Q139 108 143 137T161 135 185 126', 'none', red, 5);
  const print =
    paths('M141 70H242V183H141Z', paper) +
    '<clipPath id="ra-photo"><rect x="149" y="78" width="85" height="85"/></clipPath>' +
    `<image href="${asset('portrait.webp')}" clip-path="url(#ra-photo)" x="128" y="52" width="125" height="125"/>` +
    paths('M153 173H181', 'none', ink, 4) +
    paths('M170 61 209 63 211 79 166 77Z', cyan, ink, 3);
  return (
    lines +
    `<g transform="rotate(-10 150 100)">${cover}</g><g transform="rotate(11 200 130)">${group('lift', print)}</g>`
  );
}

function mail(anonymous = false) {
  const note = anonymous
    ? dot(150, 87, 35, ink) +
      paths('M137 78C137 57 172 64 161 79L150 89V93', 'none', cyan, 8) +
      dot(150, 106, 5, cyan, 'none')
    : type(103, 86, 26, '~/nau') + paths('M107 98H183M107 110H158', 'none', ink, 4);
  return (
    lines +
    `<g transform="rotate(-10 150 118)">
    ${paths('M60 95 143 31 157 31 240 95V184H60Z', red)}
    ${paths('M60 95 150 154 240 95 240 171 60 171Z', ink)}
    ${group('lift', paths('M87 45H211V164H87Z', paper) + note)}
    ${paths('M60 95 150 146 240 95V180H60Z', cyan)}
    ${paths('M61 111 138 143 61 181Z', 'url(#ra-print)', 'none')}
    ${paths('M60 180 139 125Q150 118 161 125L240 180Z', paper)}
    ${paths('M73 169 123 136M173 136 215 162', 'none', red, 4)}
  </g>`
  );
}

function guestbook() {
  const page =
    paths('M40 57Q93 33 144 68Q198 34 250 59V166Q187 147 144 184Q98 149 40 166Z', paper) +
    paths(
      'M40 151Q89 133 144 168V184Q94 152 40 166ZM144 169Q192 134 250 151V166Q195 147 144 184Z',
      lilac
    ) +
    paths(
      'M144 68V172M59 77Q83 64 117 84M59 92Q94 82 120 101M59 109Q76 102 90 109',
      'none',
      ink,
      5
    ) +
    paths('M163 108q9 -23 13 -3q1 12 10 -7t9 0q-2 10 26 -6M163 119l55 -9', 'none', red, 5);
  const pen =
    paths('M176 107 179 77 235 13Q258 8 259 31L203 98Z', cyan) +
    paths('M176 107 179 77 203 98Z', paper) +
    paths('M179 77 203 98M224 25 248 45M189 79 225 38', 'none', ink, 5);
  return `<g transform="rotate(-6 145 117)">${paths('M29 67 135 67 151 75 164 66 261 63V180L156 188 146 196 130 188 29 181Z', red)}${page}${group('write', pen)}</g>`;
}

function terminal() {
  const screen = paths('M82 64H196Q205 64 205 73V135H73V73Q73 64 82 64Z', ink, cyan, 3);
  const disks = repeat(3, (i) => dot(191 + 13 * i, 155, 3, i === 0 ? red : cyan, ink, 1));
  return `<g transform="rotate(-6 145 120)">
    ${paths('M139 49 108 21M139 49 183 14', 'none', ink, 11)}${paths('M139 49 108 21M139 49 183 14', 'none', paper, 4)}
    ${dot(108, 21, 8, red)}${dot(183, 14, 8, cyan)}
    ${paths('M59 57 68 43 228 43 250 63V159L231 177H73L56 162Z', lilac)}
    ${paths('M63 44H212L226 56V156L215 168H62L50 155V57Z', paper)}
    ${paths('M64 55H213V144H64Z', ink)}${screen}
    ${group('speak', paths('M93 95 108 83 123 95M156 95 171 83 186 95M121 109Q140 129 158 109', 'none', cyan, 7))}
    ${group('reply', type(85, 111, 30, '>_ nau', cyan))}
    ${paths('M72 155H135', 'none', ink, 5)}${disks}
    ${paths('M65 172H213L230 195H43Z', cyan)}${paths('M67 184H195', 'none', ink, 5)}
  </g>`;
}

function oscillator() {
  const chip =
    paths('M63 64 100 36H222L244 62 229 166 199 182H68L45 160Z', cyan) +
    paths('M61 54 196 54 218 77 199 177H68L45 156Z', '#234465') +
    paths('M76 73H183L196 85 186 133H65Z', ink, paper, 4) +
    group('scope', paths('M75 108H98L109 89 124 122 141 78 154 108H181', 'none', cyan, 6)) +
    group('reply', type(79, 113, 27, '&lt;/&gt;', cyan) + dot(171, 106, 8, red)) +
    dot(84, 151, 10, red) +
    dot(111, 151, 10, paper) +
    paths('M138 151H176M229 80 221 128', 'none', ink, 6);
  return (
    lines +
    paths('M203 50 Q213 15 248 28Q275 40 268 96T240 150L219 149', 'none', ink, 15) +
    paths('M203 50 Q213 15 248 28Q275 40 268 96T240 150L219 149', 'none', red, 7) +
    chip
  );
}

function timepiece(value = jakartaTime()) {
  const [hour, minute] = value.split(':').map(Number);
  const hand = (angle, length, width) =>
    `<g transform="rotate(${angle} 148 107)">${paths(`M148 107v-${length}`, 'none', paper, width)}</g>`;
  return (
    lines +
    paths('M98 44 81 27M202 44 219 27M110 161 88 188M188 161 211 188', 'none', ink, 17) +
    paths('M98 44 81 27M202 44 219 27M110 161 88 188M188 161 211 188', 'none', cyan, 8) +
    dot(157, 115, 81, red) +
    dot(148, 107, 81, paper) +
    dot(148, 107, 68, ink) +
    repeat(
      12,
      (i) =>
        `<g transform="rotate(${i * 30} 148 107)">${paths(`M148 48v${i % 3 ? 4 : 10}`, 'none', cyan, 5)}</g>`
    ) +
    group(
      'dial',
      hand(30 * (hour % 12) + minute / 2, 31, 9) + hand(6 * minute, 45, 6) + dot(148, 107, 8, red)
    ) +
    group('reply', type(103, 118, 31, value, cyan)) +
    paths('M174 139H240L254 151V182H174Z', cyan) +
    type(183, 172, 30, 'WIB')
  );
}

function jakartaTime() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

function mast() {
  const wave = (side) =>
    `<g transform="translate(150 56) scale(${side} 1)">${paths('M24 -21 Q44 1 24 22M43 -35 Q76 1 43 36M64 -47 Q104 1 64 48', 'none', ink, 13)}${paths('M24 -21 Q44 1 24 22M43 -35 Q76 1 43 36M64 -47 Q104 1 64 48', 'none', cyan, 6)}</g>`;
  const steel = 'M100 170 150 52 200 170M132 102H168L106 160H194L132 102';
  return (
    paths('M35 163 143 125 264 151V172L159 207 35 184Z', lilac) +
    paths('M35 163 143 125 264 151 159 188Z', paper) +
    paths('M159 188V207L264 172V151Z', red) +
    paths(steel, 'none', ink, 18) +
    paths(steel, 'none', paper, 8) +
    group('waves', wave(-1) + wave(1)) +
    dot(150, 56, 19, red) +
    dot(144, 50, 5, paper, 'none')
  );
}

// Project the actual studio/rooftop coordinates into the folded atlas.
function atlas() {
  const point = ({ x, z }) => [
    Math.round(148 + x * 5.5 + (z + 12) * 0.83),
    Math.round(134 + z * 2.12 - x * 1.2),
  ];
  const deck = stops.map((s, i) => dot(...point(s), i ? 5 : 8, i ? cyan : red, ink, 3)).join('');
  const [x, y] = point(stops[0]);
  const pin = `<g transform="translate(${x} ${y})">${paths('M0 0Q-24 -24 -24 -42A24 24 0 1 1 24 -42Q24 -24 0 0Z', red) + dot(0, -42, 10, paper)}</g>`;
  return (
    paths('M22 54 86 36 173 15 238 33 282 154 207 171 139 200 57 182Z', paper) +
    paths('M86 36 173 15 207 171 139 200Z', lilac) +
    paths('M34 82 203 39M55 155 266 105M70 100 250 58M111 187 274 147', 'none', ink, 2) +
    deck +
    group('lift', pin)
  );
}

function journal() {
  const page =
    paths('M54 52H225V184H54Z', lilac) +
    paths('M63 33H235L259 58V172H63Z', paper) +
    paths('M235 33V58H259', cyan) +
    paths('M77 48H164V60H77Z', red, 'none') +
    paths('M78 74H242M161 89H237M161 107H216M161 125H237M161 143H201M78 154H141', 'none', ink, 6) +
    paths('M79 87H142V139H79Z', cyan) +
    paths('M81 135 94 112 111 124 125 97 139 109', 'none', ink, 5);
  const pen =
    paths('M119 155 195 79 213 97 137 173 108 184Z', red) +
    paths('M120 155 137 173 108 184Z', paper) +
    paths('M191 82 209 100M125 150 142 167', 'none', ink, 5);
  return lines + `<g transform="rotate(-7 150 108)">${page}</g>` + group('write', pen);
}

// The original copy and controls stay in their own DOM nodes. Only the
// short outbound and recovery pages place their action beside a full plate.
const plates = {
  '/services': ['Switch the oscilloscope to code', oscillator],
  '/overview': ['Lift Naufal’s photograph', profileNotebook],
  '/links': ['Expand the radio signal', mast, 'spread'],
  '/ngl': ['Lift the anonymous note', () => mail(true), 'spread'],
  '/auth/error': ['Move the pen', guestbook, 'spread'],
  '/auth/sign-in': ['Move the pen', guestbook, 'spread'],
  '/404': ['Lift the studio pin', atlas, 'spread'],
  '/publications': ['Move the pen across the article', journal, 'narrow'],
  '/contact/meeting': ['Show digital time in Jakarta', timepiece],
  '/contact': ['Lift the ~/nau letter', mail],
  '/guestbook': ['Move the pen', guestbook],
  '/chat': ['Switch the nau terminal to text', terminal],
};

function software(dotFill) {
  return `<g transform="rotate(-8 175 105)">
    ${paths('M73 37H254L266 49V154L254 166H73L60 153V50Z', lilac)}
    ${paths('M75 37H254L266 49V69H60V50Z', red)}
    ${repeat(3, (i) => dot(78 + i * 14, 53, 3.5, paper, ink, 2))}
    ${paths('M116 53H239', 'none', ink, 5)}
    ${paths('M75 80H247V151H75Z', ink)}
    ${paths('M113 96 91 116 113 135M162 96 184 116 162 135M146 92 130 139', 'none', cyan, 9)}
    ${paths('M204 92H229M204 106H218M204 120H237', 'none', paper, 5)}
    ${paths('M50 97H30L20 107M49 118H23M49 138H35L23 150', 'none', cyan, 4)}
    ${dot(20, 107, 4, paper, ink, 2) + dot(23, 150, 4, paper, ink, 2)}
  </g>
  ${paths('M267 82 291 62M278 93 311 89M248 71 254 49', 'none', paper, 5)}
  ${group(
    'cursor',
    paths('M215 103 232 191 247 167 276 196 293 178 263 149 290 144Z', red) +
      paths('M209 96 226 184 241 160 270 189 287 171 257 142 284 137Z', paper) +
      paths('M218 112 231 161 239 144 256 139Z', dotFill, 'none')
  )}`;
}

function microcontroller(dotFill) {
  const pins = repeat(10, (i) => dot(86 + i * 17, 56, 4, paper, ink, 3));
  return `<g transform="rotate(10 162 98)">
    ${paths('M68 52H256V156L246 166H76L65 154Z', lilac)}
    ${paths('M66 52L76 42H246L256 52V142L246 152H76L66 142Z', cyan)}
    ${pins}<g transform="translate(0 82)">${pins}</g>
    ${paths('M47 74H89V120H47Z', paper)}
    ${paths('M47 91H87M47 102H87', 'none', ink, 4)}
    ${paths('M153 67H249V126H153Z', paper)}
    ${paths('M215 67H249V126H215Z', dotFill, 'none')}
    ${paths('M218 75V115H225V75H233V115H241V75', 'none', ink, 4)}
    ${paths('M101 84H128V111H101Z', ink)}
    ${paths('M122 76H136L148 87M120 119H135L147 108M130 98H151', 'none', ink, 3)}
    ${type(162, 103, 17, 'ESP32') + dot(104, 75, 6, red, ink, 3)}
  </g>
  ${group('radio-wave', paths('M264 47Q288 63 278 92M272 30Q313 51 296 97M280 13Q338 42 315 102', 'none', paper, 7))}
  ${dot(259, 70, 8, red)}`;
}

function reportBot(dotFill) {
  const data = 'M37 102H68M53 74H76L91 60M53 131H76L91 145';
  return `${paths(data, 'none', ink, 12) + paths(data, 'none', cyan, 4)}
    ${dot(37, 102, 7, paper) + dot(53, 74, 7, red) + dot(53, 131, 7, lilac)}
    <g transform="rotate(-7 145 101)">
      ${paths('M135 54V25', 'none', ink, 11) + paths('M135 54V25', 'none', cyan, 4) + dot(135, 26, 10, red)}
      ${paths('M76 82 91 69H192L205 83V128L192 143H87L76 129Z', cyan)}
      ${paths('M109 49H171L192 69V135L173 154H108L89 133V69Z', paper)}
      ${paths('M101 86Q101 70 119 70H161Q179 70 179 86V105Q179 122 161 122H119Q101 122 101 105Z', ink)}
      ${paths('M121 86V100M157 86V100', 'none', cyan, 8)}
      ${paths('M130 108Q140 116 149 108', 'none', paper, 4)}
      ${paths('M113 137H165', 'none', ink, 4)}
    </g>
    <g transform="rotate(10 234 110)">
      ${paths('M186 52H253L284 82V176H186Z', red)}
      ${paths('M178 44H245L276 75V168H178Z', paper)}
      ${paths('M245 44V75H276Z', lilac)}
      ${paths('M191 91H257M191 106H245M191 121H230', 'none', ink, 5)}
      ${paths('M181 133H274V165H181Z', dotFill, 'none')}
      ${group('approval', dot(259, 145, 37, cyan) + paths('M238 145 252 159 279 131', 'none', ink, 10))}
    </g>
    ${paths('M287 80 313 59M296 94 330 89M297 109 318 116', 'none', paper, 5)}`;
}

function microphone(dotFill) {
  return `<g transform="rotate(9 210 80)">
    ${paths('M135 32H284V133H222L199 155V133H135Z', lilac)}
    ${paths('M127 24H276V125H214L191 147V125H127Z', paper)}
    ${paths('M183 58L162 76L183 94M228 58L249 76L228 94M213 52L198 101', 'none', ink, 8)}
  </g>
  <g transform="rotate(-8 108 104)">
    ${paths('M98 135H118V177H98Z', cyan)}
    ${paths('M67 188L79 171H137L151 188Z', paper)}
    ${paths('M62 99A46 46 0 0 0 154 99V89M62 99V89', 'none', ink, 16)}
    ${paths('M62 99A46 46 0 0 0 154 99V89M62 99V89', 'none', cyan, 7)}
    ${paths('M76 65A32 32 0 0 1 140 65V99A32 32 0 0 1 76 99Z', red)}
    ${paths('M79 65A29 29 0 0 1 137 65V99A29 29 0 0 1 79 99Z', dotFill, 'none')}
    ${paths('M77 65H98M77 78H98M77 91H98M139 65H118M139 78H118M139 91H118', 'none', ink, 5)}
  </g>
  ${group('sound-lines', paths('M50 51L30 36M52 69L19 64M55 90L35 95M289 76L317 64M289 96H331M289 116L314 125', 'none', cyan, 6))}`;
}

const serviceExamples = [
  [software, '#7046c6'],
  [microcontroller, '#246b81'],
  [reportBot, '#943054'],
  [microphone, '#7046c6'],
];

function servicePlate(index) {
  const [draw, ground] = serviceExamples[index];
  const id = 'ra-dots-' + index;
  const dots = 'url(#' + id + ')';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 348 214" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">
    <defs><pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">${dot(2, 2, 1.55, ink, 'none')}</pattern></defs>
    ${paths('M11 168 57 130 12 133 108 70 96 38 168 67 270 10 252 52 337 30 300 85 343 93 261 141 304 164 178 168 123 206 126 180 23 196 62 164Z', ground, 'none')}
    ${paths('M29 175 192 55 306 48 250 151 107 187Z', dots, 'none')}
    ${paths('M34 191 100 176M253 51 328 20', 'none', cyan, 3)}
    ${draw(dots)}${spark(67, 167, 0.76)}${spark(313, 139, 0.62)}
  </svg>`;
}

export function projectionArt(path, index = 0) {
  if (path === '/services' && serviceExamples[index]) return servicePlate(index);
  if (!Object.hasOwn(plates, path)) return '';
  return sheet(plates[path][1]());
}

export function serviceExample(index) {
  return `<div class="ra-sample">${servicePlate(index)}</div>`;
}

/** Enrich one mounted reader. No API calls or global listeners. */
export function decorate(main, path, signal) {
  const heading = main.querySelector('h1');
  if (!heading || signal.aborted || main.querySelector('.ra-plate')) return;
  const route = heading.textContent === 'Off the map.' ? '/404' : path;
  if (!Object.hasOwn(plates, route)) return;
  const [label, draw, layout = 'spot'] = plates[route];
  const plate = document.createElement('div');
  plate.className = 'ra-plate ra-' + layout;
  heading.before(plate);
  const copy = document.createElement('div');
  copy.className = 'ra-title';
  copy.append(heading);
  if (layout === 'spread') {
    for (const sibling of [...main.children]) {
      if (sibling.matches('a.btn, a.plain, p, small, button.btn')) copy.append(sibling);
    }
  }
  const tool = document.createElement('button');
  tool.type = 'button';
  tool.className = 'ra-tool';
  tool.setAttribute('aria-label', label);
  tool.setAttribute('aria-pressed', 'false');
  tool.title = label;
  const paint = (body) => {
    tool.innerHTML = sheet(body) + '<span aria-hidden="true">↻</span>';
  };
  if (draw === timepiece) {
    // This shows the current local time, independent of the booking slots.
    let timer;
    const tick = () => {
      const value = jakartaTime();
      tool.title = label + ' · ' + value + ' WIB';
      tool.setAttribute('aria-label', tool.title);
      paint(timepiece(value));
      timer = setTimeout(tick, 60050 - (Date.now() % 60000));
    };
    tick();
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  } else paint(draw());
  tool.addEventListener(
    'click',
    () => {
      tool.setAttribute('aria-pressed', String(tool.getAttribute('aria-pressed') !== 'true'));
    },
    { signal }
  );
  plate.append(copy, tool);
}
