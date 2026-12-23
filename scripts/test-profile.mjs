// Quality gate for the committed files: data, generated images and README.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CARD_KEYS } from './lib/cards.mjs';
import { SAFE_URL, validateProjects } from './lib/render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

let failures = 0;

function assert(condition, message) {
  if (condition) return console.log(`  ✓ PASSED: ${message}`);
  console.error(`  ❌ FAILED: ${message}`);
  failures++;
}

/** Run a group of checks; a crash inside it counts as one failure. */
function section(name, check) {
  try {
    check();
  } catch (e) {
    assert(false, `${name}: ${e.message}`);
  }
}

console.log('Running Profile Quality Gate & Schema Tests...');

let projects = [];
section('projects.json', () => {
  projects = validateProjects(JSON.parse(read('data/projects.json')));
  assert(projects.length > 0, `projects.json has ${projects.length} valid entries`);
  const cards = projects.filter(p => p.card);
  assert(cards.every(p => CARD_KEYS.includes(p.card)), 'every card in projects.json has artwork');
  assert(new Set(cards.map(p => p.card)).size === cards.length, 'no card artwork is used twice');
  // Longer summaries would run off the right edge of the 400px card.
  for (const p of cards) assert(p.summary.length <= 46, `card summary for '${p.name}' fits (${p.summary.length}/46)`);
});

section('articles.json', () => {
  const articles = JSON.parse(read('data/articles.json'));
  assert(articles.length > 0, `articles.json has ${articles.length} entries`);
  for (const a of articles) {
    assert(!!a.title && a.url?.startsWith('https://github.com/OxDurgeshxO/') && SAFE_URL.test(a.url), `Article '${a.title}' has a title and links to one of my repos`);
  }
});

section('status.json', () => {
  const status = JSON.parse(read('data/status.json'));
  assert(!!status.project && !!status.focus && SAFE_URL.test(status.url), 'status.json has project, focus and a safe url');
});

section('link-health.json', () => {
  const health = JSON.parse(read('data/link-health.json'));
  assert(health && typeof health === 'object' && !Array.isArray(health), 'link-health.json is an object');
});

// A bare '&' is invalid XML: browsers then refuse to render the whole SVG.
const BARE_AMP = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/;

section('README.md', () => {
  const readme = read('README.md');
  for (const slot of ['FOCUS', 'PROJECTS', 'ARTICLES', 'SKYLINE']) {
    assert(readme.includes(`<!-- ${slot}:START -->`) && readme.includes(`<!-- ${slot}:END -->`), `README.md contains slot '${slot}'`);
  }
  assert(readme.includes('https://durgesh-portfolio.pages.dev/resume.pdf'), 'README links directly to resume.pdf');

  const images = ['hero', 'skyline', ...projects.filter(p => p.card).map(p => `card-${p.card}`)];
  for (const base of images) {
    for (const mode of ['dark', 'light']) {
      const file = `assets/${base}-${mode}.svg`;
      assert(readme.includes(file), `README shows ${file}`);
      const svg = read(file);
      assert(/^<svg[\s\S]*<\/svg>\s*$/.test(svg), `${file} is a complete <svg> document`);
      assert(!svg.includes('prefers-color-scheme'), `${file} is a flattened ${mode} variant`);
      assert(svg.includes('prefers-reduced-motion'), `${file} respects reduced motion`);
      assert(!BARE_AMP.test(svg), `${file} has no unescaped '&'`);
      assert(!/NaN|undefined/.test(svg.replace(/base64,[^)]*/, '')), `${file} has no broken values`);
    }
  }
});

if (failures > 0) {
  console.error(`\n❌ Quality gate failed with ${failures} assertion failure(s).`);
  process.exit(1);
}
console.log('\n✨ All quality gate assertions passed (exit 0).');
