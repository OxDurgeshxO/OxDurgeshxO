import { escapeCell, escapeXml } from './escape.mjs';

const RAW = 'https://raw.githubusercontent.com/OxDurgeshxO/OxDurgeshxO/main/assets';

const slotRegex = name => new RegExp(`<!-- ${name}:START -->\\n?([\\s\\S]*?)\\n?<!-- ${name}:END -->`);

export function readSlot(content, name) {
  const m = content.match(slotRegex(name));
  return m ? m[1] : null;
}

export function replaceSlot(content, name, inner) {
  const regex = slotRegex(name);
  if (!regex.test(content)) throw new Error(`Slot marker <!-- ${name}:START --> not found in README.md`);
  return content.replace(regex, () => `<!-- ${name}:START -->\n${inner}\n<!-- ${name}:END -->`);
}

/** https links that cannot break out of the HTML or Markdown they are put in. */
export const SAFE_URL = /^https:\/\/[^\s"'<>()]+$/;

export const REQUIRED_PROJECT_FIELDS = ['name', 'repo', 'summary'];

export function validateProjects(projects) {
  if (!Array.isArray(projects)) throw new Error('data/projects.json must contain a JSON array of projects.');
  projects.forEach((p, i) => {
    for (const field of REQUIRED_PROJECT_FIELDS) {
      if (!p[field]) throw new Error(`Project at index ${i} (${p.name || 'unnamed'}) is missing required field: '${field}'`);
    }
    if (!/^[\w.-]+\/[\w.-]+$/.test(p.repo)) throw new Error(`Project '${p.name}' has invalid repo slug '${p.repo}'`);
    if (p.demo && !SAFE_URL.test(p.demo)) throw new Error(`Project '${p.name}' demo must be an https:// link without spaces, quotes or brackets`);
  });
  return projects;
}

/** An <img> that follows the viewer's GitHub theme. */
export function picture(base, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="${RAW}/${base}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="${RAW}/${base}-light.svg"><img src="${RAW}/${base}-dark.svg" width="${width}" alt="${escapeXml(alt)}"></picture>`;
}

const repoUrl = p => `https://github.com/${p.repo}`;

/** Projects with a `card` get an animated card; the rest go in the list below. */
export function renderProjects(projects) {
  // Fixed pixel widths: two cards fit side by side on desktop and wrap to one on a phone.
  const cards = projects.filter(p => p.card)
    .map(p => `<a href="${p.demo || repoUrl(p)}">${picture(`card-${p.card}`, `${p.name}: ${p.summary}. Open the ${p.demo ? 'live demo' : 'source'}.`, 400)}</a>`);
  const list = projects.filter(p => !p.card)
    .map(p => `- **[${escapeCell(p.name)}](${repoUrl(p)})**: ${escapeCell(p.summary)}${p.demo ? ` [Live demo](${p.demo})` : ''}`);
  const sources = projects.filter(p => p.card && p.demo).map(p => `[${escapeCell(p.name)}](${repoUrl(p)})`);

  return [
    `<p align="center">\n${cards.join('\n')}\n</p>`,
    sources.length ? `Source for the demos above: ${sources.join(', ')}` : '',
    list.length ? `### More projects\n\n${list.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}

export const renderArticles = articles => articles.map(a => `- [${escapeCell(a.title)}](${a.url})`).join('\n');

export function renderFocus(status) {
  if (!status?.project || !status?.url) return '';
  return `Currently building **[${escapeCell(status.project)}](${status.url})**. ${escapeCell(status.focus)}`.trim().replace(/[^.!?]$/, '$&.');
}
