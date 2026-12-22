import { escapeXml } from './escape.mjs';
import { SPACE_GROTESK } from './font.mjs';

/**
 * Templates are authored once with a dark `:root` palette plus an
 * `@media (prefers-color-scheme: light)` override. `themeVariant` flattens that
 * into an explicit dark or light file so the README can pick the variant that
 * matches the viewer's *GitHub* theme via <picture>, rather than their OS theme.
 */
const MEDIA_BLOCK = /\s*@media\s*\(prefers-color-scheme:\s*light\)\s*\{\s*(:root\s*\{[^}]*\})\s*\}/;
const ROOT_BLOCK = /:root\s*\{[^}]*\}/;

export function themeVariant(svg, mode) {
  const media = svg.match(MEDIA_BLOCK);
  if (!media) throw new Error('SVG has no prefers-color-scheme: light block to flatten');
  const withoutMedia = svg.replace(MEDIA_BLOCK, '');
  if (mode === 'dark') return withoutMedia;
  if (mode === 'light') return withoutMedia.replace(ROOT_BLOCK, media[1]);
  throw new Error(`Unknown theme mode: ${mode}`);
}

// Dark values are the portfolio's "Neural Signal" theme; light ones are the same
// hues darkened until text passes WCAG AA on a white card.
const PALETTE = `
    :root { --canvas: #08090c; --card: #101318; --line: #232c36; --text: #f2f5f7; --body: #c3cbd4; --muted: #8d99a6; --teal: #5eead4; --sky: #7dd3fc; --ray: .13; }
    @media (prefers-color-scheme: light) {
      :root { --canvas: #eef6f5; --card: #ffffff; --line: #d3dee1; --text: #0c1b1f; --body: #33474d; --muted: #53666d; --teal: #0f766e; --sky: #0369a1; --ray: .06; }
    }`;

/**
 * Wrap artwork in the shared palette, fonts and rounded frame. Without CSS
 * animation every drawing must still be a complete picture, because that is
 * what a visitor who prefers reduced motion gets.
 */
export function frame({ width, height, label, css = '', fill = 'card', body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(label)}">
  <style>${PALETTE}
    @font-face { font-family: 'SG'; font-weight: 300 700; src: url(data:font/woff2;base64,${SPACE_GROTESK}) format('woff2'); }
    text { font-family: 'SG', 'Segoe UI', system-ui, sans-serif; fill: var(--text); }
    .mono, .mono tspan { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace; }
    .body { fill: var(--body); } .muted { fill: var(--muted); } .teal { fill: var(--teal); } .sky { fill: var(--sky); } .line { fill: var(--line); } .card { fill: var(--card); }
    ${css}
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  </style>
  <clipPath id="frame"><rect width="${width}" height="${height}" rx="12"/></clipPath>
  <g clip-path="url(#frame)">
    <rect width="${width}" height="${height}" style="fill: var(--${fill})"/>
    ${body}
  </g>
  <rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="11.5" fill="none" style="stroke: var(--line)"/>
</svg>
`;
}

// [angle from vertical in degrees, half-width in degrees, colour]
const RAYS = [
  [-68, 3.2, 'teal'], [-56, 1.4, 'sky'], [-47, 4, 'teal'], [-35, 1.8, 'teal'], [-27, 3, 'sky'], [-17, 1.4, 'teal'], [-8, 2.6, 'teal'],
  [2, 1.6, 'sky'], [10, 3.4, 'teal'], [21, 1.6, 'teal'], [30, 3, 'sky'], [41, 2, 'teal'], [51, 3.8, 'teal'], [63, 1.8, 'sky'], [71, 3, 'teal'],
];

/** Banner: light rays from the portfolio's hero behind the name and one plain sentence. */
export function heroSvg({ name, lines, role, status }) {
  const [cx, cy, length] = [423, -70, 1100];
  const point = deg => {
    const a = (deg * Math.PI) / 180;
    return `${(cx + length * Math.sin(a)).toFixed(0)},${(cy + length * Math.cos(a)).toFixed(0)}`;
  };
  // Nested wedges give each ray a soft edge without a blur filter.
  const rays = RAYS.map(([deg, half, colour], i) => {
    const wedges = [1.5, 1.25, 1, 0.75, 0.5, 0.25].map(k => `<polygon points="${cx},${cy} ${point(deg - half * k)} ${point(deg + half * k)}"/>`).join('');
    return `<g class="ray" style="fill: url(#${colour}); animation-delay: -${((i * 2.3) % 9).toFixed(1)}s">${wedges}</g>`;
  }).join('\n    ');
  const gradient = id => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="560"><stop offset=".1" style="stop-color: var(--${id}); stop-opacity: var(--ray)"/><stop offset="1" style="stop-color: var(--${id}); stop-opacity: 0"/></radialGradient>`;

  return frame({
    width: 846,
    height: 330,
    fill: 'canvas',
    label: `${name}. ${lines.join(' ')} ${role}. ${status}.`,
    css: `.ray { animation: ray 9s ease-in-out infinite; } @keyframes ray { 50% { opacity: .25; } }`,
    body: `<defs>${gradient('teal')}${gradient('sky')}</defs>
    ${rays}
    <text x="40" y="136" font-size="84" font-weight="500" letter-spacing="-2.5">${escapeXml(name)}</text>
    ${lines.map((l, i) => `<text x="43" y="${194 + i * 42}" font-size="32" class="body">${escapeXml(l)}</text>`).join('\n    ')}
    <text x="43" y="296" font-size="21" class="teal">${escapeXml(role)}</text>
    <text x="803" y="296" font-size="21" class="body" text-anchor="end">${escapeXml(status)}</text>`,
  });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SKYLINE_WEEKS = 26;

/**
 * Recent weekly contribution totals drawn as buildings. Heights are linear, so
 * a week with twice the contributions is twice as tall.
 * @param {{total: number, weeks: {start: string, count: number}[]}} data
 */
export function skylineSvg({ total, weeks }) {
  const shown = weeks.slice(-SKYLINE_WEEKS);
  const [left, ground, tallest, step, width] = [352, 166, 134, 17.5, 14];
  const max = Math.max(1, ...shown.map(w => w.count));

  const buildings = shown.map(({ count }, i) => {
    const x = left + i * step;
    const h = count ? Math.max(4, Math.round((count / max) * tallest)) : 2;
    // Windows, lit in a fixed pattern so an unchanged week redraws identically.
    let windows = '';
    for (let row = 0; row < Math.floor((h - 8) / 11); row++) {
      for (let col = 0; col < 2; col++) {
        const seed = (i * 7 + row * 5 + col * 3) % 8;
        if (seed < 5) windows += `<rect x="${(x + 2.5 + col * 5.5).toFixed(1)}" y="${ground - h + 7 + row * 11}" width="3.5" height="5" class="win${seed === 0 ? ' blink' : ''}" style="animation-delay: -${(row * 1.7 + i) % 7}s"/>`;
      }
    }
    return `<g class="rise" style="animation-delay: ${(i * 0.035).toFixed(2)}s"><rect x="${x.toFixed(1)}" y="${ground - h}" width="${width}" height="${h}" class="${count ? 'teal' : 'line'}"/>${windows}</g>`;
  }).join('\n    ');

  const month = w => MONTHS[Number(w.start.slice(5, 7)) - 1];
  const labels = shown
    .map((w, i) => ({ i, name: month(w), first: i === 0 || month(w) !== month(shown[i - 1]) }))
    // Skip a label that would run into the next month's.
    .filter((l, n, all) => l.first && !all.slice(n + 1, n + 3).some(next => next.first))
    .map(l => `<text x="${(left + l.i * step).toFixed(1)}" y="188" font-size="14" class="muted">${l.name}</text>`)
    .join('');

  return frame({
    width: 846,
    height: 206,
    label: skylineLabel({ total }),
    css: `.win { fill: var(--card); opacity: .55; } .blink { animation: blink 7s steps(1) infinite; } @keyframes blink { 70% { opacity: 0; } }
    .rise { transform-origin: 0 ${ground}px; animation: rise .7s cubic-bezier(.2,.8,.2,1) backwards; } @keyframes rise { from { transform: scaleY(0); } }`,
    body: `<text x="40" y="108" font-size="80" font-weight="500" letter-spacing="1">${Number(total).toLocaleString('en-US')}</text>
    <text x="43" y="142" font-size="20" class="body">contributions this past year</text>
    <text x="43" y="168" font-size="15" class="muted">Last ${shown.length} weeks shown</text>
    ${buildings}
    <rect x="${left - 6}" y="${ground}" width="${(shown.length * step + 8).toFixed(1)}" height="1.5" class="line"/>
    ${labels}`,
  });
}

export const skylineLabel = ({ total }) =>
  `${Number(total).toLocaleString('en-US')} GitHub contributions in the past year, with the last ${SKYLINE_WEEKS} weeks drawn as a skyline`;
