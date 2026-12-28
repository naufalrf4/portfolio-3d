import { asset } from '../../shared/assets.js';
import { stops } from '../../shared/paths.js';
import { work } from './projects.js';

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
const group = (name, body) => `<g class="ra-${name}">${body}</g>`;
const type = (x, y, size, text, color = ink) =>
  `<text x="${x}" y="${y}" fill="${color}" font-family="monospace" font-size="${size}" font-weight="900" letter-spacing="-1">${text}</text>`;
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

// Each toggle moves physical parts of the illustration, never a form or a
// sign-in state. The host page continues to own every real action.
function badge() {
  return (
    lines +
    paths('M107 3 148 58 199 4 215 4 154 84 138 84 84 3Z', red) +
    paths('M102 4 144 65M195 10 158 54', 'none', paper, 3) +
    group(
      'swing',
      `<g transform="rotate(-9 149 102)">
    ${paths('M64 58 235 58 247 70 247 171 237 182 66 182 55 171 55 68Z', cyan)}
    ${paths('M58 48 229 48 241 60 241 161 231 172 60 172 49 161 49 58Z', paper)}
    ${paths('M160 49H228L239 61V118L195 172H160Z', lilac, 'none')}
    ${paths('M201 50H228L239 61V118L195 172H173Z', 'url(#ra-print)', 'none')}
    ${paths('M125 62H165', 'none', ink, 9)}
    <image href="${asset('avatar.webp')}" x="65" y="77" width="76" height="76"/>
    <rect x="65" y="77" width="76" height="76" stroke="${ink}" stroke-width="4" fill="none"/>
    ${type(151, 106, 24, '~/nau')}
    ${repeat(11, (i) => paths(`M${155 + i * 6} 124v${i % 2 ? 16 : 23}`, 'none', ink, i % 3 ? 2 : 5))}
    </g>`
    )
  );
}

function fieldNotes() {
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
    `<image href="${asset('avatar.webp')}" x="149" y="78" width="85" height="85"/>` +
    paths('M153 173H181', 'none', ink, 4) +
    paths('M170 61 209 63 211 79 166 77Z', cyan, ink, 3);
  return (
    lines +
    `<g transform="rotate(-10 150 100)">${cover}</g><g transform="rotate(11 200 130)">${group('lift', print)}</g>`
  );
}

function guestPass() {
  const ticket =
    paths('M53 48H248V83Q223 101 248 118V156H53V118Q78 101 53 83Z', paper) +
    paths('M99 53V151H57V121Q82 101 57 80V53Z', lilac, 'none') +
    repeat(6, (i) => paths(`M100 ${55 + 17 * i}v7`, 'none', ink, 4)) +
    repeat(8, (i) => paths(`M${115 + 12 * i} 66v16`, 'none', ink, i % 3 ? 3 : 7)) +
    type(114, 131, 33, 'GUEST');
  const key =
    paths('M134 171H219V148H134Z', cyan) +
    paths('M191 169H216V185H201V180H191Z', cyan) +
    dot(126, 159, 30, red) +
    dot(126, 159, 12, ink, paper, 4);
  return (
    lines +
    `<g transform="rotate(-11 150 106)">${ticket}</g><g transform="rotate(12 155 170)">${group('lift', key)}</g>`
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

function failedPass() {
  const torn = 'M131 46 122 83 144 85 120 108 135 117 108 157';
  return (
    lines +
    `<g transform="rotate(8 150 106)">
    ${paths('M131 46H52V83Q75 98 52 113V157H108L135 117 120 108 144 85 122 83Z', paper)}
    ${paths(torn, 'none', cyan, 5)}
    ${repeat(5, (i) => paths(`M88 ${58 + i * 20}v10`, 'none', ink, 5))}
    ${group(
      'tear',
      paths('M163 57H244V94Q221 109 244 124V168H140L167 128 152 119 176 96 154 94Z', red) +
        paths('M186 88 219 122M219 88 186 122', 'none', paper, 12)
    )}
  </g>`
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

// Project an eight-sided tube over a (2,3) torus knot, matching the Play
// experiment. Painter-sort the triangles without allocating another WebGL context.
export function knotPreview() {
  return sheet(knot(28));
}
function knot(count = 48) {
  const round = Math.round,
    { sin, cos, PI } = Math;
  const mesh = Array.from({ length: count }, (_, i) => {
    const u = (4 * PI * i) / count,
      v = u * 1.5;
    return Array.from({ length: 8 }, (_, j) => {
      const a = (j * PI) / 4,
        r = 1 + 0.5 * cos(v) + 0.26 * cos(a),
        z = 0.5 * sin(v) + 0.26 * sin(a);
      return [round(142 + 60 * r * cos(u)), round(106 + 55 * r * sin(u) - 8 * z), z];
    });
  });
  const faces = [];
  for (let i = 0; i < count; i++)
    for (let j = 0; j < 8; j++) {
      const next = (i + 1) % count,
        m = (j + 1) % 8;
      const a = mesh[i][j],
        b = mesh[next][j],
        c = mesh[next][m],
        d = mesh[i][m];
      for (const [p, q, r] of [
        [a, b, c],
        [a, c, d],
      ]) {
        if ((q[0] - p[0]) * (r[1] - p[1]) < (r[0] - p[0]) * (q[1] - p[1])) continue;
        const path = `M${p[0]} ${p[1]}L${q[0]} ${q[1]} ${r[0]} ${r[1]}Z`;
        faces.push([
          p[2] + q[2] + r[2],
          paths(path, [cyan, paper, lilac, red, red, red, lilac, cyan][j], ink, 0.88),
        ]);
      }
    }
  return group(
    'knot',
    faces
      .sort((a, b) => a[0] - b[0])
      .map(([, path]) => path)
      .join('')
  );
}

// The article describes a single step along the tube. Remove its surface
// to expose the two octagonal rings and their connecting edges.
function tube() {
  const point = (i, far = false) => {
    const angle = (i * Math.PI) / 4;
    return [
      Math.round((far ? 201 : 95) + 45 * Math.cos(angle)),
      Math.round((far ? 85 : 130) + 64 * Math.sin(angle)),
    ];
  };
  const ring = (far) => {
    const outline = 'M' + repeat(8, (i) => point(i, far).join(' ') + ' ') + 'Z';
    return (
      paths(outline, ink, paper, 4) +
      repeat(8, (i) => dot(...point(i, far), 6, far ? red : cyan, ink, 3))
    );
  };
  const edges = repeat(8, (i) => paths(`M${point(i)}L${point(i, true)}`, 'none', cyan, 3));
  const skin = repeat(4, (k) => {
    const i = k - 3;
    return (
      paths(
        `M${point(i)}L${point(i, true)} ${point(i + 1, true)}Z`,
        [paper, cyan, lilac, red][k],
        ink,
        3
      ) +
      paths(
        `M${point(i)}L${point(i + 1, true)} ${point(i + 1)}Z`,
        [cyan, lilac, red, '#bf3752'][k],
        ink,
        3
      )
    );
  });
  return ring(true) + edges + group('skin', skin) + ring(false);
}

// The original copy and controls stay in their own DOM nodes. Only the
// short outbound and recovery pages place their action beside a full plate.
const plates = {
  '/services': ['Switch the oscilloscope to code', oscillator],
  '/overview': ['Lift Naufal’s photograph', fieldNotes],
  '/links': ['Expand the radio signal', mast, 'spread'],
  '/ngl': ['Lift the anonymous note', () => mail(true), 'spread'],
  '/cv': ['Turn Naufal’s studio badge', badge],
  '/auth/error': ['Separate the torn ticket', failedPass, 'spread'],
  '/auth/sign-in': ['Lift the guestbook key', guestPass, 'spread'],
  '/404': ['Lift the studio pin', atlas, 'spread'],
  '/publications': ['Show the knot wireframe', knot, 'narrow'],
  '/publications/ink-knot': ['Reveal the two eight-sided rings', tube, 'article'],
  '/contact/meeting': ['Show digital time in Jakarta', timepiece],
  '/contact': ['Lift the letter', mail],
  '/guestbook': ['Move the pen', guestbook],
  '/chat': ['Switch the terminal to text', terminal],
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

function cameraPrinter(dotFill) {
  const camera =
    dot(155, 86, 49, ink) +
    dot(155, 86, 41, cyan) +
    dot(155, 86, 33, '#343064') +
    dot(155, 86, 23, ink) +
    dot(145, 74, 9, paper, 'none') +
    dot(165, 97, 4, cyan, 'none');
  return `<g transform="rotate(6 180 100)">
    ${paths('M75 59 112 34H242L270 47V128L239 150H87L75 138Z', lilac)}
    ${paths('M75 59H226L239 70V150H87L75 138Z', paper)}
    ${paths('M239 71 270 48V127L239 150Z', cyan)}
    ${paths('M241 100 268 81V125L241 145Z', dotFill, 'none')}
    ${paths('M95 51V36H124V51Z', red)}
    ${paths('M84 104H230V138H84Z', red, 'none')}
    ${paths('M91 132H221', 'none', ink, 11)}
    ${group(
      'receipt',
      paths(
        'M110 132H205L223 191 210 185 199 194 187 188 176 197 164 191 152 200 141 194 128 202Z',
        paper
      ) +
        paths('M125 144H160L170 179H135Z', ink, 'none') +
        dot(145, 153, 5, cyan, 'none') +
        paths('M136 175 146 159 154 166 159 161 165 175Z', lilac, 'none') +
        paths('M172 145H197M175 155H201M179 166H193', 'none', ink, 4)
    )}
    ${camera}
    ${dot(216, 81, 7, red, ink, 3) + dot(93, 82, 4, ink)}
  </g>
  ${paths('M47 80 20 70M48 101 12 105M54 121 37 137', 'none', paper, 5)}
  ${paths('M274 39Q294 28 308 48M263 23Q300 2 324 37', 'none', cyan, 6)}
  ${dot(287, 56, 6, cyan, ink, 3)}`;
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

const serviceExamples = [
  ['digistar-club', software, '#7046c6'],
  ['photobon-id-hardware-device', cameraPrinter, '#246b81'],
  ['monevhub', reportBot, '#943054'],
];

function servicePlate(index) {
  const [, draw, ground] = serviceExamples[index];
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

// Services retain their local case studies and ink illustrations without a JS runtime.
export function serviceExample(index) {
  const [slug] = serviceExamples[index];
  const [, title] = work.find(([id]) => id === slug);
  return `<a class="ra-sample" href="#/projects/${slug}">${servicePlate(index)}<span>${title} ↗</span></a>`;
}

function projectInserts(main, path) {
  if (path !== '/services') return;
  const sections = main.querySelectorAll('section');
  serviceExamples.forEach(([slug], i) => {
    const section = sections[i],
      item = work.find(([id]) => id === slug);
    if (!section || !item || section.querySelector?.('.ra-sample')) return;
    const sample = document.createElement('a');
    sample.className = 'ra-sample';
    sample.dataset.path = '/projects/' + slug;
    sample.href = (location.protocol === 'file:' ? '#' : '') + sample.dataset.path;
    sample.innerHTML = servicePlate(i);
    const label = document.createElement('span');
    label.textContent = item[1] + ' ↗';
    sample.append(label);
    section.classList.add('ra-service');
    section.append(sample);
  });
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
      tool.setAttribute('aria-description', 'Current time in Jakarta is ' + value + ' WIB.');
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
  projectInserts(main, path);
}
