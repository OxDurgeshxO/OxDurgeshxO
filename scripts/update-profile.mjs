#!/usr/bin/env node
// Profile README sync engine: regenerates stats cards and README slots from
// data/*.json + the GitHub API. Usage: node scripts/update-profile.mjs [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { fetchProfileStats, fetchPublicEvents, pingDemos } from './lib/github.mjs';
import { calculateStreaks } from './lib/streaks.mjs';
import { aggregateLanguages, generateStatsSvg, generateStreakSvg, generateTopLangsSvg, themeVariant } from './lib/svg.mjs';
import {
  formatActivity, renderArticles, renderFocus, renderLastUpdated, renderProjectsTable,
  replaceSlot, validateProjects, withoutTimestamp,
} from './lib/render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = {
  readme: path.join(ROOT, 'README.md'),
  projects: path.join(ROOT, 'data', 'projects.json'),
  articles: path.join(ROOT, 'data', 'articles.json'),
  status: path.join(ROOT, 'data', 'status.json'),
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

async function updateStatsCards() {
  if (!TOKEN) {
    console.warn('GITHUB_TOKEN not set: skipping stats cards (existing SVGs preserved).');
    return;
  }
  try {
    const { repos, days, totals } = await fetchProfileStats(USERNAME, TOKEN);
    writeThemed(P.stats, 'github-stats', generateStatsSvg({ username: USERNAME, ...totals }));
    writeThemed(P.stats, 'top-langs', generateTopLangsSvg(aggregateLanguages(repos)));
    if (days.length) writeThemed(P.stats, 'streak-stats', generateStreakSvg(calculateStreaks(days)));
    console.log(`Stats cards generated from ${repos.length} non-fork repos.`);
  } catch (err) {
    console.warn(`Could not generate stats cards (existing SVGs preserved): ${err.message}`);
  }
}

async function main() {
  const projects = validateProjects(readJson(P.projects));
  const articles = readJson(P.articles, []);

  applyDispatchInputs();
  // In dry-run, dispatch inputs are not written, so re-read whatever is on disk.
  const status = readJson(P.status, null);

  if (fs.existsSync(P.banner)) writeThemed(path.dirname(P.banner), 'architecture-topology', fs.readFileSync(P.banner, 'utf8'));
  await updateStatsCards();

  if (process.env.PING_DEMOS !== '0') {
    console.log('Pinging live demos (best effort)...');
    await pingDemos(projects);
  }

  const current = fs.readFileSync(P.readme, 'utf8');
  let next = current;
  next = replaceSlot(next, 'FOCUS', renderFocus(status));
  next = replaceSlot(next, 'PROJECTS_TABLE', renderProjectsTable(projects));
  next = replaceSlot(next, 'ARTICLES', renderArticles(articles));

  try {
    const events = await fetchPublicEvents(USERNAME, TOKEN);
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
