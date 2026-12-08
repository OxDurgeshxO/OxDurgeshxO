#!/usr/bin/env node
// Profile README sync engine: regenerates stats cards and README slots from
// data/*.json + the GitHub API. Usage: node scripts/update-profile.mjs [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createIssue, fetchCommitMessage, fetchProfileStats, fetchPublicEvents, listOpenIssues, resolveIssue,
} from './lib/github.mjs';
import { checkLinks, collectLinks, planIssues, updateHealth } from './lib/links.mjs';
import { calculateStreaks } from './lib/streaks.mjs';
import { aggregateLanguages, generateStatsSvg, generateStreakSvg, generateTopLangsSvg, themeVariant } from './lib/svg.mjs';
import {
  formatActivity, pushesNeedingMessages, renderArticles, renderFocus, renderLastUpdated, renderProjectsTable,
  replaceSlot, validateProjects, withoutTimestamp,
} from './lib/render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = {
  readme: path.join(ROOT, 'README.md'),
  projects: path.join(ROOT, 'data', 'projects.json'),
  articles: path.join(ROOT, 'data', 'articles.json'),
  status: path.join(ROOT, 'data', 'status.json'),
  linkHealth: path.join(ROOT, 'data', 'link-health.json'),
  stats: path.join(ROOT, 'stats'),
  banner: path.join(ROOT, 'assets', 'architecture-topology.svg'),
};

const USERNAME = process.env.PROFILE_USERNAME || process.env.GITHUB_REPOSITORY_OWNER || 'OxDurgeshxO';
const TOKEN = process.env.GITHUB_TOKEN;
const DRY_RUN = process.argv.includes('--dry-run');
const changed = [];

const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback);

function writeIfChanged(file, content) {
  const prev = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (prev === content) return false;
  changed.push(path.relative(ROOT, file));
  if (!DRY_RUN) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, 'utf8');
  }
  return true;
}

/** Write a theme-adaptive SVG as explicit -dark / -light files. */
function writeThemed(dir, base, adaptiveSvg) {
  writeIfChanged(path.join(dir, `${base}-dark.svg`), themeVariant(adaptiveSvg, 'dark'));
  writeIfChanged(path.join(dir, `${base}-light.svg`), themeVariant(adaptiveSvg, 'light'));
}

function applyDispatchInputs() {
  const project = process.env.INPUT_FOCUS_PROJECT?.trim();
  if (!project) return;
  const url = process.env.INPUT_FOCUS_URL?.trim() || `https://github.com/${USERNAME}/${project}`;
  if (!url.startsWith('https://')) throw new Error(`focus_url must start with https:// (got '${url}')`);
  const status = { project, focus: process.env.INPUT_FOCUS_TEXT?.trim() || 'Active engineering milestone', url };
  writeIfChanged(P.status, `${JSON.stringify(status, null, 2)}\n`);
  console.log(`Updated data/status.json from dispatch inputs: ${project}`);
}

async function updateStatsCards(projects) {
  if (!TOKEN) {
    console.warn('GITHUB_TOKEN not set: skipping stats cards (existing SVGs preserved).');
    return;
  }
  try {
    const { repos, days, totals } = await fetchProfileStats(USERNAME, TOKEN);
    writeThemed(P.stats, 'github-stats', generateStatsSvg({
      username: USERNAME,
      ...totals,
      liveDemos: projects.filter(p => p.demo).length,
      packages: projects.filter(p => p.package).length,
    }));
    writeThemed(P.stats, 'top-langs', generateTopLangsSvg(aggregateLanguages(repos)));
    if (days.length) writeThemed(P.stats, 'streak-stats', generateStreakSvg(calculateStreaks(days)));
    console.log(`Stats cards generated from ${repos.length} non-fork repos.`);
  } catch (err) {
    console.warn(`Could not generate stats cards (existing SVGs preserved): ${err.message}`);
  }
}

/** Fill in commit messages the Events API no longer includes (best effort). */
async function enrichPushMessages(events) {
  const pushes = pushesNeedingMessages(events, USERNAME);
  await Promise.all(pushes.map(async e => {
    try {
      const message = await fetchCommitMessage(e.repo.name, e.payload.head, TOKEN);
      if (message) e.payload.commits = [{ message }];
    } catch (err) {
      console.warn(`  ⚠ commit message for ${e.repo.name}@${e.payload.head.slice(0, 7)}: ${err.message}`);
    }
  }));
}

/**
 * Check demo/article links, persist consecutive-failure counts, and open or
 * close "Broken link" issues. Issue management only runs inside Actions.
 * The health file is not counted as a README change (no timestamp bump).
 */
async function runLinkHealth(projects, articles) {
  console.log('Checking live demo and article links...');
  const results = await checkLinks(collectLinks(projects, articles));
  for (const r of results) console.log(`  ${r.error ? `✗ ${r.error}` : `HTTP ${r.status}`}  ${r.label}`);

  const state = updateHealth(readJson(P.linkHealth, {}), results);
  const serialized = `${JSON.stringify(state, null, 2)}\n`;
  const prev = fs.existsSync(P.linkHealth) ? fs.readFileSync(P.linkHealth, 'utf8') : null;
  if (serialized !== prev && !DRY_RUN) fs.writeFileSync(P.linkHealth, serialized, 'utf8');

  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !TOKEN || DRY_RUN) return;
  try {
    const { toOpen, toClose } = planIssues(state, await listOpenIssues(repo, TOKEN));
    for (const issue of toOpen) {
      const created = await createIssue(repo, TOKEN, issue);
      console.log(`  Opened issue #${created.number}: ${issue.title}`);
    }
    for (const issue of toClose) {
      await resolveIssue(repo, TOKEN, issue.number, 'The link is responding again (or is no longer listed), so the sync closed this issue.');
      console.log(`  Closed issue #${issue.number}: ${issue.title}`);
    }
  } catch (err) {
    console.warn(`Link-health issue sync failed: ${err.message}`);
  }
}

async function main() {
  const projects = validateProjects(readJson(P.projects));
  const articles = readJson(P.articles, []);

  applyDispatchInputs();
  // In dry-run, dispatch inputs are not written, so re-read whatever is on disk.
  const status = readJson(P.status, null);

  if (fs.existsSync(P.banner)) writeThemed(path.dirname(P.banner), 'architecture-topology', fs.readFileSync(P.banner, 'utf8'));
  await updateStatsCards(projects);

  if (process.env.LINK_CHECK !== '0') await runLinkHealth(projects, articles);

  const current = fs.readFileSync(P.readme, 'utf8');
  let next = current;
  next = replaceSlot(next, 'FOCUS', renderFocus(status));
  next = replaceSlot(next, 'PROJECTS_TABLE', renderProjectsTable(projects));
  next = replaceSlot(next, 'ARTICLES', renderArticles(articles));

  try {
    const events = await fetchPublicEvents(USERNAME, TOKEN);
    await enrichPushMessages(events);
    next = replaceSlot(next, 'ACTIVITY', formatActivity(events, USERNAME));
  } catch (err) {
    console.warn(`Activity feed unavailable, keeping previous entries: ${err.message}`);
  }

  // Only bump the timestamp when something real changed, so idle runs make no commit.
  const substantive = withoutTimestamp(next) !== withoutTimestamp(current) || changed.length > 0;
  if (substantive) {
    next = replaceSlot(next, 'LAST_UPDATED', renderLastUpdated());
    writeIfChanged(P.readme, next);
  }

  console.log(changed.length
    ? `${DRY_RUN ? '[dry-run] Would update' : 'Updated'}: ${changed.join(', ')}`
    : 'No changes: README and stats are already up to date.');
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
