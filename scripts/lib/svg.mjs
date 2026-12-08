import { escapeXml } from './escape.mjs';

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Ubuntu, sans-serif";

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

export function generateStatsSvg({ username, totalStars, totalCommits, totalPRs, totalIssues, contributedTo }) {
  const rows = [
    ['#e0af68', 'Total Stars Earned:', totalStars],
    ['#7aa2f7', 'Commits (Past Year):', totalCommits],
    ['#bb9af7', 'Total PRs:', totalPRs],
    ['#7dcfff', 'Total Issues:', totalIssues],
    ['#9ece6a', 'Contributed to (Repos):', contributedTo],
  ];
  const body = rows.map(([color, label, value], i) => `
    <g transform="translate(0, ${i * 25})">
      <circle cx="6" cy="6" r="5" fill="${color}"/>
      <text x="25" y="10" class="label">${escapeXml(label)}</text>
      <text x="320" y="10" class="stat">${escapeXml(value)}</text>
    </g>`).join('');

  return `<svg width="495" height="195" viewBox="0 0 495 195" fill="none" xmlns="http://www.w3.org/2000/svg">
  <style>
    :root {
      --bg: #1a1b27;
      --border: #24283b;
      --title: #70a5fd;
      --label: #a9b1d6;
      --stat: #38bdf8;
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: #f8fafc;
        --border: #e2e8f0;
        --title: #0284c7;
        --label: #475569;
        --stat: #0f172a;
      }
    }
    .card-bg { fill: var(--bg); stroke: var(--border); }
    .title { font: 700 18px ${FONT}; fill: var(--title); }
    .label { font: 400 14px ${FONT}; fill: var(--label); }
    .stat { font: 700 14px ${FONT}; fill: var(--stat); }
  </style>
  <rect x="0.5" y="0.5" rx="10" height="194" width="494" class="card-bg" stroke-width="1"/>
  <g transform="translate(25, 35)">
    <text x="0" y="0" class="title">${escapeXml(username)}'s GitHub Stats</text>
  </g>
  <g transform="translate(25, 70)">${body}
  </g>
</svg>
`;
}

export function aggregateLanguages(repos) {
  const langMap = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges ?? []) {
      const { name, color } = edge.node;
      const entry = langMap.get(name) ?? { name, color, size: 0 };
      entry.size += edge.size;
      langMap.set(name, entry);
    }
  }
  return [...langMap.values()].sort((a, b) => b.size - a.size);
}

export function generateTopLangsSvg(languages) {
  const top = languages.slice(0, 5);
  const totalSize = languages.reduce((acc, l) => acc + l.size, 0) || 1;
  const withPct = top.map(l => ({ ...l, pct: (l.size / totalSize) * 100 }));

  let barX = 0;
  const bars = withPct.map(l => {
    const width = (l.pct / 100) * 440;
    const rect = `<rect x="${barX.toFixed(1)}" y="0" width="${width.toFixed(1)}" height="10" fill="${escapeXml(l.color || '#858585')}"/>`;
    barX += width;
    return rect;
  }).join('');

  const item = (l, x, y) => `
    <g transform="translate(${x}, ${y})">
      <circle cx="6" cy="6" r="5" fill="${escapeXml(l.color || '#858585')}"/>
      <text x="22" y="10" class="label">${escapeXml(l.name)}</text>
      <text x="160" y="10" class="stat">${l.pct.toFixed(1)}%</text>
    </g>`;
  const list = withPct.map((l, i) => (i < 3 ? item(l, 0, i * 24) : item(l, 220, (i - 3) * 24))).join('');

  return `<svg width="495" height="195" viewBox="0 0 495 195" fill="none" xmlns="http://www.w3.org/2000/svg">
  <style>
    :root {
      --bg: #1a1b27;
      --border: #24283b;
      --track: #24283b;
      --title: #70a5fd;
      --label: #a9b1d6;
      --stat: #38bdf8;
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: #f8fafc;
        --border: #e2e8f0;
        --track: #e2e8f0;
        --title: #0284c7;
        --label: #475569;
        --stat: #0f172a;
      }
    }
    .card-bg { fill: var(--bg); stroke: var(--border); }
    .bar-track { fill: var(--track); }
    .title { font: 700 18px ${FONT}; fill: var(--title); }
    .label { font: 400 13px ${FONT}; fill: var(--label); }
    .stat { font: 700 13px ${FONT}; fill: var(--stat); }
  </style>
  <rect x="0.5" y="0.5" rx="10" height="194" width="494" class="card-bg" stroke-width="1"/>
  <g transform="translate(25, 35)">
    <text x="0" y="0" class="title">Most Used Languages</text>
  </g>
  <clipPath id="bar-clip"><rect x="0" y="0" width="440" height="10" rx="5"/></clipPath>
  <g transform="translate(25, 55)">
    <rect x="0" y="0" width="440" height="10" rx="5" class="bar-track"/>
    <g clip-path="url(#bar-clip)">${bars}</g>
  </g>
  <g transform="translate(25, 85)">${list}
  </g>
</svg>
`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatShortDate(d) {
  if (!d) return '';
  const [, m, day] = d.split('-');
  return `${MONTHS[Number(m) - 1]} ${Number(day)}`;
}

export function generateStreakSvg({ total, currentStreak, longestStreak, currentStreakStart, currentStreakEnd }) {
  const range = currentStreak > 0 ? `${formatShortDate(currentStreakStart)} - ${formatShortDate(currentStreakEnd)}` : 'Inactive';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 495 195" width="495" height="195">
  <style>
    :root {
      --bg: #1a1b27;
      --border: #24283b;
      --line: #24283b;
      --title: #70a5fd;
      --label: #38bdae;
      --num: #70a5fd;
      --curr: #bf91f3;
      --ring: #70a5fd;
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: #f8fafc;
        --border: #e2e8f0;
        --line: #e2e8f0;
        --title: #0369a1;
        --label: #0d9488;
        --num: #0284c7;
        --curr: #7c3aed;
        --ring: #0284c7;
      }
    }
    .card-bg { fill: var(--bg); stroke: var(--border); }
    .div-line { stroke: var(--line); }
    .ring-line { stroke: var(--ring); }
    .title { font: 700 14px ${FONT}; fill: var(--title); }
    .label { font: 400 12px ${FONT}; fill: var(--label); }
    .num { font: 700 28px ${FONT}; fill: var(--num); }
    .curr { font: 700 28px ${FONT}; fill: var(--curr); }
    .curr-label { font: 700 14px ${FONT}; fill: var(--curr); }
  </style>
  <rect x="0.5" y="0.5" rx="8" height="194" width="494" class="card-bg" stroke-width="1"/>
  <line x1="165" y1="28" x2="165" y2="170" class="div-line" stroke-width="1"/>
  <line x1="330" y1="28" x2="330" y2="170" class="div-line" stroke-width="1"/>

  <g transform="translate(82.5, 48)">
    <text x="0" y="32" text-anchor="middle" class="num">${Number(total)}</text>
    <text x="0" y="65" text-anchor="middle" class="title">Total Contributions</text>
    <text x="0" y="90" text-anchor="middle" class="label">Past Year</text>
  </g>

  <g transform="translate(247.5, 48)">
    <circle cx="0" cy="22" r="38" fill="none" class="ring-line" stroke-width="4"/>
    <text x="0" y="32" text-anchor="middle" class="curr">${Number(currentStreak)}</text>
    <text x="0" y="80" text-anchor="middle" class="curr-label">Current Streak</text>
    <text x="0" y="102" text-anchor="middle" class="label">${escapeXml(range)}</text>
  </g>

  <g transform="translate(412.5, 48)">
    <text x="0" y="32" text-anchor="middle" class="num">${Number(longestStreak)}</text>
    <text x="0" y="65" text-anchor="middle" class="title">Longest Streak</text>
    <text x="0" y="90" text-anchor="middle" class="label">Past Year</text>
  </g>
</svg>
`;
}
