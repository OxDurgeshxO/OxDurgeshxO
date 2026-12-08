import { escapeCell, escapeInline, truncate } from './escape.mjs';

export const DEFAULT_FOCUS = {
  project: 'durgesh-flagship-portfolio',
  focus: 'Architecting Next.js 3D WebGPU particle physics compute engine',
  url: 'https://github.com/OxDurgeshxO/durgesh-flagship-portfolio',
};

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

/** README with the LAST_UPDATED slot blanked, used to detect substantive changes. */
export function withoutTimestamp(content) {
  return content.replace(slotRegex('LAST_UPDATED'), '<!-- LAST_UPDATED -->');
}

export const REQUIRED_PROJECT_FIELDS = ['name', 'repo', 'domain', 'stack', 'highlights'];

export function validateProjects(projects) {
  if (!Array.isArray(projects)) throw new Error('data/projects.json must contain a JSON array of projects.');
  projects.forEach((p, i) => {
    for (const field of REQUIRED_PROJECT_FIELDS) {
      if (!p[field]) throw new Error(`Project at index ${i} (${p.name || 'unnamed'}) is missing required field: '${field}'`);
    }
    if (!/^[\w.-]+\/[\w.-]+$/.test(p.repo)) throw new Error(`Project '${p.name}' has invalid repo slug '${p.repo}'`);
    if (p.demo && !p.demo.startsWith('https://')) throw new Error(`Project '${p.name}' demo must use https://`);
  });
  return projects;
}

const TABLE_HEADER = '| Project | Domain | Stack | Highlights & Architecture | CI Status |\n| :--- | :--- | :--- | :--- | :--- |';

function formatProjectRow(p) {
  let link = `[**${escapeCell(p.name)}**](https://github.com/${p.repo})`;
  if (p.demo) link += `<br/>[🔗 *Live Demo*](${p.demo})`;
  else if (p.package) link += `<br/>[📦 *${escapeCell(p.package)}*](https://github.com/${p.repo})`;

  const badge = p.ciWorkflow
    ? `[![CI](https://img.shields.io/github/actions/workflow/status/${p.repo}/${p.ciWorkflow}?label=CI&style=flat-square)](https://github.com/${p.repo}/actions/workflows/${p.ciWorkflow})`
    : `[![Repo](https://img.shields.io/badge/Status-Active-brightgreen?style=flat-square)](https://github.com/${p.repo})`;

  return `| ${link} | ${escapeCell(p.domain)} | ${escapeCell(p.stack)} | ${escapeCell(p.highlights)} | ${badge} |`;
}

export function renderProjectsTable(projects) {
  const featured = projects.filter(p => p.featured);
  const others = projects.filter(p => !p.featured);

  let output = `${TABLE_HEADER}\n${featured.map(formatProjectRow).join('\n')}`;
  if (others.length > 0) {
    output += `\n\n<details>\n<summary><b>📂 View ${others.length} More Engineering Projects (Agents, Compilers, ML & 3D Tools)</b></summary>\n<br/>\n\n`;
    output += `${TABLE_HEADER}\n${others.map(formatProjectRow).join('\n')}\n\n</details>`;
  }
  return output;
}

export function renderArticles(articles) {
  if (!Array.isArray(articles) || articles.length === 0) return '_Technical deep-dives updating soon._';
  return articles
    .map(a => `- 📝 **[${escapeCell(a.title)}](${a.url})** &mdash; \`${escapeCell(a.topic)}\`${a.date ? ` <sub>${escapeCell(a.date)}</sub>` : ''}`)
    .join('\n');
}

export function renderFocus(status) {
  const s = status?.project && status?.url ? status : DEFAULT_FOCUS;
  return `> 🔭 **Currently Building:** [**${escapeCell(s.project)}**](${s.url}) &mdash; *${escapeCell(s.focus || DEFAULT_FOCUS.focus)}*`;
}

export function renderLastUpdated(now = new Date()) {
  const ts = `${now.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  return `<p align="center">\n  <sub>⚡ Last synchronized: <b>${ts}</b></sub>\n</p>`;
}

const code = (s) => `\`${String(s).replace(/`/g, "'")}\``;
const repoLink = (repo) => `[${code(repo)}](https://github.com/${repo})`;

const isProfileRepo = (repo, username) => repo?.toLowerCase() === `${username}/${username}`.toLowerCase();

/**
 * PushEvents that will be shown in the feed but carry no commit message
 * (GitHub trimmed `commits` from the Events API in 2025). One per repo per day,
 * newest first, so the caller can fetch just those messages.
 */
export function pushesNeedingMessages(events, username, max = 8) {
  const seen = new Set();
  const out = [];
  for (const e of events) {
    if (out.length >= max) break;
    if (e.type !== 'PushEvent' || isProfileRepo(e.repo?.name, username)) continue;
    const key = `${e.repo.name}:${(e.created_at || '').slice(0, 10)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!e.payload?.commits?.length && e.payload?.head) out.push(e);
  }
  return out;
}

/**
 * Turn GitHub public events into README bullet lines. Substantive work (PRs,
 * releases, pushes, new repos, issues) is preferred; stars only fill in when
 * there is too little else, and at most one is shown.
 *
 * Copes with the trimmed Events API payloads GitHub introduced in 2025
 * (PushEvent without `commits`/`size`, PullRequestEvent without `title`).
 */
export function formatActivity(events, username, limit = 5) {
  const seen = new Set();
  const main = [];
  const filler = [];

  for (const e of events) {
    const repo = e.repo?.name;
    if (!repo || isProfileRepo(repo, username)) continue;
    const date = (e.created_at || '').slice(0, 10);
    const p = e.payload ?? {};
    const once = (key) => (seen.has(key) ? false : (seen.add(key), true));
    let line = null;

    switch (e.type) {
      case 'PushEvent': {
        if (!once(`push:${repo}:${date}`)) break;
        const msg = p.commits?.length ? p.commits[p.commits.length - 1].message?.split('\n')[0] : null;
        const branch = (p.ref || '').replace(/^refs\/heads\//, '');
        const target = p.head ? `https://github.com/${repo}/commit/${p.head}` : `https://github.com/${repo}`;
        line = msg
          ? `- 🚀 **${date}** &mdash; Pushed to ${repoLink(repo)}: [*${escapeInline(truncate(msg))}*](${target})`
          : `- 🚀 **${date}** &mdash; [Pushed](${target}) to ${repoLink(repo)}${branch ? ` on ${code(branch)}` : ''}`;
        break;
      }
      case 'PullRequestEvent': {
        const pr = p.pull_request ?? {};
        const num = pr.number ?? p.number;
        if (!num) break;
        let verb = null;
        if (p.action === 'opened' || p.action === 'reopened') verb = p.action === 'opened' ? 'Opened' : 'Reopened';
        else if (p.action === 'closed' && pr.merged) verb = 'Merged';
        if (!verb || !once(`pr:${repo}:${num}:${verb}`)) break;
        const title = pr.title ? ` ${escapeInline(truncate(pr.title, 70))}` : '';
        line = `- 🔀 **${date}** &mdash; ${verb} PR [#${num}${title}](https://github.com/${repo}/pull/${num}) on ${repoLink(repo)}`;
        break;
      }
      case 'IssuesEvent': {
        const num = p.issue?.number;
        if (p.action !== 'opened' || !num || !once(`issue:${repo}:${num}`)) break;
        const title = p.issue?.title ? ` ${escapeInline(truncate(p.issue.title, 70))}` : '';
        line = `- 🐛 **${date}** &mdash; Opened issue [#${num}${title}](https://github.com/${repo}/issues/${num}) on ${repoLink(repo)}`;
        break;
      }
      case 'ReleaseEvent': {
        const tag = p.release?.tag_name;
        if (!tag || !once(`release:${repo}:${tag}`)) break;
        line = `- 📦 **${date}** &mdash; Released [${code(tag)}](https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}) on ${repoLink(repo)}`;
        break;
      }
      case 'CreateEvent': {
        if (p.ref_type !== 'repository' || !once(`create:${repo}`)) break;
        line = `- ✨ **${date}** &mdash; Created repository ${repoLink(repo)}`;
        break;
      }
      case 'ForkEvent': {
        const forkee = p.forkee?.full_name;
        if (!forkee || !once(`fork:${repo}`)) break;
        line = `- 🍴 **${date}** &mdash; Forked ${repoLink(repo)} to ${repoLink(forkee)}`;
        break;
      }
      case 'WatchEvent': {
        if (p.action === 'started' && filler.length === 0 && once(`star:${repo}`)) {
          filler.push({ at: e.created_at, line: `- ⭐ **${date}** &mdash; Starred ${repoLink(repo)}` });
        }
        break;
      }
      default:
        break;
    }
    if (line) main.push({ at: e.created_at, line });
  }

  const picked = main.slice(0, limit);
  if (picked.length < limit) picked.push(...filler);
  picked.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  return picked.length ? picked.map(x => x.line).join('\n') : '_No recent public activity._';
}
