// Project cards: each one animates what the project does, using output captured
// from the project itself. The key is the `card` field in data/projects.json.
import { escapeXml } from './escape.mjs';
import { frame } from './svg.mjs';

const CHAR = 0.6; // monospace advance in em; textLength pins it on every platform
const mono = (x, y, text, cls = '', size = 14) =>
  `<text x="${x}" y="${y}" font-size="${size}" class="mono ${cls}" textLength="${(text.length * CHAR * size).toFixed(1)}">${escapeXml(text)}</text>`;

/** Keyframes that show an element from `from`% of the loop until just before it restarts. */
const appear = (name, from) => `@keyframes ${name} { 0%, ${from}% { opacity: 0; } ${from + 1}%, 97% { opacity: 1; } 100% { opacity: 0; } }`;

/** Start loops part-way in, on the finished picture, so a card is never blank when the page opens. */
const startAt = (seconds, selector) => `${selector} { animation-delay: -${seconds}s; }`;

/** Replies are the exact bytes mini-redis sends back for these commands. */
function miniRedis() {
  const size = 16;
  const at = column => 22 + column * CHAR * size;
  const put = (column, y, text, cls) => mono(at(column).toFixed(1), y, text, cls, size);
  const typed = (id, y, text, from, to) => {
    const width = +(text.length * CHAR * size).toFixed(1);
    return {
      css: `@keyframes ${id} { 0%, ${from}% { opacity: 1; transform: none; animation-timing-function: steps(${text.length}); } ${to}% { opacity: 1; transform: translateX(${width}px); } ${to + 0.1}%, 100% { opacity: 0; transform: translateX(${width}px); } } .${id} { animation: ${id} 9s infinite; }`,
      svg: `${put(2, y, text)}<rect class="card ${id}" x="${at(2) - 1}" y="${y - 16}" width="${width + 2}" height="22" opacity="0"/>`,
    };
  };
  const set = typed('t1', 38, 'SET lang typescript', 3, 20);
  const get = typed('t2', 97, 'GET lang', 36, 45);
  return {
    css: `${set.css} ${get.css} ${appear('r1', 23)} ${appear('r2', 48)} .r1 { animation: r1 9s infinite; } .r2 { animation: r2 9s infinite; } ${startAt(5, '.t1, .t2, .r1, .r2')}`,
    body: `${put(0, 38, '>', 'muted')}${set.svg}
    <g class="r1">${put(0, 64, '+OK', 'teal')}${put(3, 64, '\\r\\n', 'muted')}${put(0, 97, '>', 'muted')}</g>
    ${get.svg}
    <g class="r2">${put(0, 123, '$10', 'sky')}${put(3, 123, '\\r\\n', 'muted')}${put(7, 123, 'typescript', 'sky')}${put(17, 123, '\\r\\n', 'muted')}</g>`,
  };
}

/**
 * A squat driven by nested joint rotations, so limb lengths stay fixed. States and
 * order come from SquatRepCounter; it calls the bottom at a knee angle of 95 or less.
 */
function fitness() {
  const phases = [['standing', 176, 0, 18], ['descending', 128, 18, 40], ['inflection', 82, 40, 60], ['ascending', 131, 60, 82]];
  const joint = (name, stand, squat) =>
    `@keyframes ${name} { 0%, 16%, 84%, 100% { transform: rotate(${stand}deg); } 42%, 58% { transform: rotate(${squat}deg); } } .${name} { transform: rotate(${squat}deg); animation: ${name} 5s ease-in-out infinite; }`;
  const [ax, ground] = [104, 128];
  const [knee, hip, shoulder] = [ground - 30, ground - 61, ground - 94];
  const dot = y => `<circle cx="${ax}" cy="${y}" r="4" style="fill: var(--text)"/>`;
  const bone = (y1, y2, colour = 'teal') => `<line x1="${ax}" y1="${y1}" x2="${ax}" y2="${y2}" style="stroke: var(--${colour})"/>`;

  // "standing" also covers the last stretch of the loop, after the rep completes.
  const window = ([name, , from, to]) => (name === 'standing'
    ? `@keyframes ${name} { 0% { opacity: 1; } ${to}% { opacity: 0; } 82% { opacity: 1; } }`
    : `@keyframes ${name} { 0% { opacity: 0; } ${from}% { opacity: 1; } ${to}% { opacity: 0; } }`);

  return {
    css: `${joint('shank', 0, 28)} ${joint('thigh', 0, -98)} ${joint('torso', 0, 108)} ${joint('arm', 168, 54)}
    .shank { transform-origin: ${ax}px ${ground}px; } .thigh { transform-origin: ${ax}px ${knee}px; } .torso { transform-origin: ${ax}px ${hip}px; } .arm { transform-origin: ${ax}px ${shoulder}px; }
    ${phases.map(p => `${window(p)} .on-${p[0]} { opacity: ${p[0] === 'inflection' ? 1 : 0}; animation: ${p[0]} 5s steps(1) infinite; }`).join(' ')}`,
    body: `<rect x="44" y="${ground + 4}" width="136" height="2" class="line"/>
    <g stroke-width="5" stroke-linecap="round" fill="none">
      <line x1="${ax}" y1="${ground}" x2="${ax + 14}" y2="${ground}" style="stroke: var(--teal)"/>
      <g class="shank">${bone(ground, knee)}
        <g class="thigh">${bone(knee, hip)}
          <g class="torso">${bone(hip, shoulder)}<circle cx="${ax}" cy="${shoulder - 15}" r="8" stroke="none" style="fill: var(--text)"/>
            <g class="arm">${bone(shoulder, shoulder - 29, 'sky')}</g>${dot(shoulder)}${dot(hip)}
          </g>${dot(knee)}
        </g>
      </g>${dot(ground)}
    </g>
    ${phases.map(([name, angle], i) => `${mono(236, 60 + i * 23, name, 'muted')}<g class="on-${name}"><circle cx="224" cy="${55 + i * 23}" r="3.5" class="teal"/>${mono(236, 60 + i * 23, name, 'teal')}${mono(236, 32, `knee ${angle}°`)}</g>`).join('\n    ')}`,
  };
}

/** The exchange is the one in the project's own screenshot. */
function jarvis() {
  const [cx, cy] = [78, 72];
  const ring = (r, dash, width, colour, seconds, direction = 'normal') =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke-width="${width}" stroke-dasharray="${dash}" class="spin" style="stroke: var(--${colour}); animation-duration: ${seconds}s; animation-direction: ${direction}"/>`;
  const bars = Array.from({ length: 27 }, (_, i) => {
    const h = Math.round(6 + 22 * Math.abs(Math.sin(i * 0.62)) * Math.sin((Math.PI * (i + 1)) / 28));
    return `<rect x="${160 + i * 8}" y="${74 - h / 2}" width="4" height="${h}" rx="2" class="sky wave" style="animation-delay: -${((i * 0.17) % 1.2).toFixed(2)}s"/>`;
  }).join('');
  return {
    css: `.spin { transform-origin: ${cx}px ${cy}px; animation: spin linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }
    .wave { transform-origin: 0 74px; animation: wave 1.2s ease-in-out infinite; } @keyframes wave { 50% { transform: scaleY(.3); } }
    .core { transform-origin: ${cx}px ${cy}px; animation: core 2.4s ease-in-out infinite; } @keyframes core { 50% { transform: scale(.82); } }
    ${appear('ask', 4)} ${appear('answer', 42)} .ask { animation: ask 8s infinite; } .answer { animation: answer 8s infinite; } ${startAt(4, '.ask, .answer')}`,
    body: `${ring(48, '3 6.42', 4, 'line', 40)}${ring(40, '58 25.8', 2.5, 'teal', 14)}${ring(31, '22 10.46', 5, 'sky', 9, 'reverse')}
    <circle cx="${cx}" cy="${cy}" r="21" fill="none" stroke-width="1.5" style="stroke: var(--teal)"/><circle cx="${cx}" cy="${cy}" r="12" class="teal core"/>
    <text x="160" y="42" font-size="17" class="body ask">What is 24 * 18?</text>
    ${bars}
    <text x="160" y="116" font-size="17" font-weight="500" class="answer">That would be 432, sir.</text>`,
  };
}

/** Scores are RoleRadar's matcher run on its bundled "Aspiring ML Engineer" sample resume. */
function roleRadar() {
  const scores = [['Data Scientist', 94], ['Data Analyst', 79], ['NLP Engineer', 67]];
  // [skill, x, skeleton bars before/after as [x, width]]
  const rows = [['python', 72, [[34, 30], [124, 22]]], ['scikit-learn', 34, [[128, 18]]], ['sql', 86, [[34, 44], [114, 32]]], ['pandas', 34, [[86, 60]]]];
  const y = i => 44 + i * 24;
  return {
    css: `@keyframes scan { 0%, 4% { transform: none; opacity: 1; } 38% { transform: translateY(108px); opacity: 1; } 42%, 100% { transform: translateY(108px); opacity: 0; } } .scan { opacity: 0; animation: scan 8s ease-in-out infinite; }
    ${rows.map((_, i) => `${appear(`hit${i}`, 11 + i * 7)} .hit${i} { animation: hit${i} 8s infinite; }`).join(' ')}
    ${scores.map((_, i) => `@keyframes grow${i} { 0%, ${42 + i * 4}% { transform: scaleX(0); } ${56 + i * 4}%, 97% { transform: none; } 100% { transform: scaleX(0); } } .grow${i} { transform-origin: 196px 0; animation: grow${i} 8s cubic-bezier(.2,.8,.2,1) infinite; } ${appear(`num${i}`, 50 + i * 4)} .num${i} { animation: num${i} 8s infinite; }`).join(' ')}
    ${startAt(5.3, '.scan, [class^=hit], [class*=grow], [class^=num]')}`,
    body: `<rect x="22.5" y="20.5" width="136" height="112" rx="6" fill="none" style="stroke: var(--line)"/>
    ${rows.map(([skill, x, bars], i) => `${bars.map(([bx, w]) => `<rect x="${bx}" y="${y(i) - 8}" width="${w}" height="7" rx="3.5" class="line"/>`).join('')}${mono(x, y(i), skill, 'muted', 12)}<g class="hit${i}">${mono(x, y(i), skill, 'teal', 12)}</g>`).join('\n    ')}
    <rect x="16" y="22" width="149" height="2" class="sky scan"/>
    ${scores.map(([role, score], i) => `<text x="196" y="${36 + i * 37}" font-size="15" class="body">${role}</text><g class="num${i}"><text x="378" y="${36 + i * 37}" font-size="15" font-weight="500" text-anchor="end">${score}%</text></g><rect x="196" y="${44 + i * 37}" width="182" height="6" rx="3" class="line"/><rect x="196" y="${44 + i * 37}" width="${(182 * score / 100).toFixed(1)}" height="6" rx="3" class="teal grow${i}"/>`).join('\n    ')}`,
  };
}

const ART = { 'mini-redis': miniRedis, fitness, jarvis, 'role-radar': roleRadar };
export const CARD_KEYS = Object.keys(ART);

export function cardSvg({ card, name, summary, demo }) {
  if (!ART[card]) throw new Error(`Unknown card '${card}' (expected one of: ${CARD_KEYS.join(', ')})`);
  const { css, body } = ART[card]();
  return frame({
    width: 400,
    height: 216,
    label: `${name}: ${summary}`,
    css,
    body: `${body}
    <text x="22" y="174" font-size="20" font-weight="500">${escapeXml(name)}</text>
    <text x="378" y="174" font-size="14" class="teal" text-anchor="end">${demo ? 'Live demo' : 'Source'}</text>
    <text x="22" y="197" font-size="14.5" class="muted">${escapeXml(summary)}</text>`,
  });
}
