#!/usr/bin/env node
// Profile README sync engine: regenerates the images in assets/ and the README slots
// from data/*.json + the GitHub API. Usage: node scripts/update-profile.mjs [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cardSvg } from './lib/cards.mjs';
import { createIssue, fetchContributions, listOpenIssues, resolveIssue } from './lib/github.mjs';
import { checkLinks, collectLinks, planIssues, updateHealth } from './lib/links.mjs';
import { picture, renderArticles, renderFocus, renderProjects, replaceSlot, SAFE_URL, validateProjects } from './lib/render.mjs';
import { heroSvg, skylineLabel, skylineSvg, themeVariant } from './lib/svg.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = {
  readme: path.join(ROOT, 'README.md'),
  projects: path.join(ROOT, 'data', 'projects.json'),
  articles: path.join(ROOT, 'data', 'articles.json'),
  status: path.join(ROOT, 'data', 'status.json'),
  linkHealth: path.join(ROOT, 'data', 'link-health.json'),
  assets: path.join(ROOT, 'assets'),
};

// README.md repeats this text in the banner's alt attribute.
const HERO = {
  name: 'Durgesh Dutt Sinha',
  lines: ['I build voice assistants, ML classifiers', 'and a Redis from scratch.'],
  role: 'AI/ML engineer, Pune',
  status: 'Open to AI/ML roles',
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
function writeThemed(base, adaptiveSvg) {
  for (const mode of ['dark', 'light']) writeIfChanged(path.join(P.assets, `${base}-${mode}.svg`), themeVariant(adaptiveSvg, mode));
}

function applyDispatchInputs() {
  const project = process.env.INPUT_FOCUS_PROJECT?.trim();
  if (!project) return;
  const url = process.env.INPUT_FOCUS_URL?.trim() || `https://github.com/${USERNAME}/${project}`;
  if (!SAFE_URL.test(url)) throw new Error('focus_url must be an https:// link without spaces, quotes or brackets');
  const status = { project, focus: process.env.INPUT_FOCUS_TEXT?.trim() || 'Active engineering milestone', url };
  writeIfChanged(P.status, `${JSON.stringify(status, null, 2)}\n`);
  console.log(`Updated data/status.json from dispatch inputs: ${project}`);
}

/** Redraw the skyline. Returns its README markup, or null to keep the previous one. */
async function updateSkyline() {
  if (!TOKEN) {
    console.warn('GITHUB_TOKEN not set: keeping the existing contribution skyline.');
    return null;
  }
  try {
    const data = await fetchContributions(USERNAME, TOKEN);
    writeThemed('skyline', skylineSvg(data));
    console.log(`Skyline drawn from ${data.total} contributions.`);
    return `<p align="center">${picture('skyline', skylineLabel(data), '100%')}</p>`;
  } catch {
    // Not logging the error itself: the request it came from carries the token.
    console.warn('Could not draw the skyline (keeping the existing one): check that GITHUB_TOKEN is valid and the GitHub API is up.');
    return null;
  }
}

/**
 * Check demo/article links, persist consecutive-failure counts, and open or
 * close "Broken link" issues. Issue management only runs inside Actions.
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

  writeThemed('hero', heroSvg(HERO));
  for (const p of projects.filter(x => x.card)) writeThemed(`card-${p.card}`, cardSvg(p));
  const skyline = await updateSkyline();

  if (process.env.LINK_CHECK !== '0') await runLinkHealth(projects, articles);

  let readme = fs.readFileSync(P.readme, 'utf8');
  readme = replaceSlot(readme, 'FOCUS', renderFocus(status));
  readme = replaceSlot(readme, 'PROJECTS', renderProjects(projects));
  readme = replaceSlot(readme, 'ARTICLES', renderArticles(articles));
  if (skyline) readme = replaceSlot(readme, 'SKYLINE', skyline);
  writeIfChanged(P.readme, readme);

  console.log(changed.length
    ? `${DRY_RUN ? '[dry-run] Would update' : 'Updated'}: ${changed.join(', ')}`
    : 'No changes: README and images are already up to date.');
}

main().catch(err => {
  // API errors are caught earlier. The stack leaves out the error's `cause` and other fields.
  console.error('Fatal:', err.stack);
  process.exit(1);
});
