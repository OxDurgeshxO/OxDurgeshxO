import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PROJECTS_PATH = path.join(ROOT_DIR, 'data', 'projects.json');
const ARTICLES_PATH = path.join(ROOT_DIR, 'data', 'articles.json');
const STATUS_PATH = path.join(ROOT_DIR, 'data', 'status.json');
const STATS_DIR = path.join(ROOT_DIR, 'stats');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const README_PATH = path.join(ROOT_DIR, 'README.md');

let failures = 0;

function assert(condition, message) {
  if (!condition) {
    console.error(`  ❌ FAILED: ${message}`);
    failures++;
  } else {
    console.log(`  ✓ PASSED: ${message}`);
  }
}

console.log('Running Profile Quality Gate & Schema Tests...');

// 1. Validate projects.json
let projects = [];
try {
  projects = JSON.parse(fs.readFileSync(PROJECTS_PATH, 'utf8'));
  assert(Array.isArray(projects) && projects.length > 0, `projects.json contains ${projects.length} entries`);
  const required = ['name', 'repo', 'domain', 'stack', 'highlights'];
  for (const p of projects) {
    for (const field of required) {
      assert(!!p[field], `${p.name || 'unnamed'} has field '${field}'`);
    }
  }
} catch (e) {
  assert(false, `projects.json parsing failed: ${e.message}`);
}

// 2. Validate articles.json
let articles = [];
try {
  articles = JSON.parse(fs.readFileSync(ARTICLES_PATH, 'utf8'));
  assert(Array.isArray(articles) && articles.length > 0, `articles.json has ${articles.length} entries`);
  for (const a of articles) {
    assert(!!a.title && !!a.url && !!a.topic, `Article '${a.title}' has title, url, topic`);
  }
} catch (e) {
  assert(false, `articles.json parsing failed: ${e.message}`);
}

// 3. Validate status.json
try {
  const status = JSON.parse(fs.readFileSync(STATUS_PATH, 'utf8'));
  assert(!!status.project && !!status.focus && !!status.url, `status.json has project, focus, url`);
} catch (e) {
  assert(false, `status.json parsing failed: ${e.message}`);
}

// A bare '&' is invalid XML: browsers then refuse to render the whole SVG.
const BARE_AMP_RE = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/;
const BARE_AMP = { test: svg => BARE_AMP_RE.test(svg.replace(/<!--[\s\S]*?-->/g, '')) };

// 3b. Link health state (written by the sync)
try {
  const health = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'data', 'link-health.json'), 'utf8'));
  assert(health && typeof health === 'object' && !Array.isArray(health), 'link-health.json is an object');
} catch (e) {
  assert(false, `link-health.json parsing failed: ${e.message}`);
}

// 4. Validate themed SVG cards (explicit dark/light variants, no media queries)
const themed = [
  ...['github-stats', 'top-langs', 'streak-stats'].map(b => [STATS_DIR, b]),
  [ASSETS_DIR, 'architecture-topology'],
];
for (const [dir, base] of themed) {
  for (const mode of ['dark', 'light']) {
    const file = `${base}-${mode}.svg`;
    const p = path.join(dir, file);
    assert(fs.existsSync(p), `SVG ${file} exists on disk`);
    if (!fs.existsSync(p)) continue;
    const content = fs.readFileSync(p, 'utf8');
    assert(/^<svg[\s\S]*<\/svg>\s*$/.test(content), `SVG ${file} is a complete <svg> document`);
    assert(!content.includes('prefers-color-scheme'), `SVG ${file} is a flattened ${mode} variant`);
    assert(content.length > 300, `SVG ${file} size (${content.length}b) is non-empty`);
    assert(!BARE_AMP.test(content), `SVG ${file} has no unescaped '&' (would make the image fail to render)`);
  }
}

// 5. Banner source keeps both palettes (variants are generated from it)
const bannerPath = path.join(ASSETS_DIR, 'architecture-topology.svg');
assert(fs.existsSync(bannerPath) && fs.readFileSync(bannerPath, 'utf8').includes('prefers-color-scheme: light'),
  'Banner source architecture-topology.svg has dark + light palettes');
assert(!BARE_AMP.test(fs.readFileSync(bannerPath, 'utf8')), "Banner source has no unescaped '&'");

// 6. Validate README slot markers & link health
try {
  const readme = fs.readFileSync(README_PATH, 'utf8');
  const requiredSlots = ['FOCUS', 'PROJECTS_TABLE', 'ARTICLES', 'ACTIVITY', 'LAST_UPDATED'];
  for (const slot of requiredSlots) {
    assert(readme.includes(`<!-- ${slot}:START -->`) && readme.includes(`<!-- ${slot}:END -->`), `README.md contains slot '${slot}'`);
  }

  // Check URL scheme validity across resources
  assert(readme.includes('https://durgesh-portfolio.pages.dev/resume.pdf'), 'README links directly to verified resume.pdf');
  assert(readme.includes('assets/architecture-topology-dark.svg') && readme.includes('assets/architecture-topology-light.svg'), 'README embeds themed architecture topology banner');
  for (const base of ['github-stats', 'top-langs', 'streak-stats']) {
    assert(readme.includes(`stats/${base}-dark.svg`) && readme.includes(`stats/${base}-light.svg`), `README embeds themed ${base} card`);
  }

  for (const p of projects) {
    assert(p.repo.includes('/'), `Project '${p.name}' repo slug is valid`);
    if (p.demo) {
      assert(p.demo.startsWith('https://'), `Project '${p.name}' demo uses HTTPS`);
    }
  }

  for (const a of articles) {
    assert(a.url.startsWith('https://github.com/OxDurgeshxO/'), `Article '${a.title}' links to verified GitHub documentation`);
  }
} catch (e) {
  assert(false, `README.md reading failed: ${e.message}`);
}

if (failures > 0) {
  console.error(`\n❌ Quality gate failed with ${failures} assertion failure(s).`);
  process.exit(1);
} else {
  console.log('\n✨ All quality gate assertions passed (exit 0).');
}
