import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { CARD_KEYS, cardSvg } from '../scripts/lib/cards.mjs';
import { escapeXml, escapeCell } from '../scripts/lib/escape.mjs';
import { fetchContributions, listOpenIssues, summariseWeeks } from '../scripts/lib/github.mjs';
import { classify, collectLinks, updateHealth, planIssues, issueTitle, ALERT_THRESHOLD } from '../scripts/lib/links.mjs';
import { readSlot, replaceSlot, renderArticles, renderFocus, renderProjects, validateProjects } from '../scripts/lib/render.mjs';
import { heroSvg, skylineSvg, themeVariant } from '../scripts/lib/svg.mjs';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('escapeXml neutralises markup', () => {
  assert.equal(escapeXml(`<a & "b" 'c'>`), '&lt;a &amp; &quot;b&quot; &apos;c&apos;&gt;');
});

test('escapeCell neutralises tags and newlines but keeps Markdown', () => {
  assert.equal(escapeCell('a | b\nc <x>'), 'a | b c &lt;x&gt;');
  assert.equal(escapeCell('keeps `a\\b|c` and \\*'), 'keeps `a\\b|c` and \\*');
});

test('themeVariant flattens dark and light palettes', () => {
  const svg = heroSvg({ name: 'N', lines: ['one'], role: 'r', status: 's' });
  const dark = themeVariant(svg, 'dark');
  const light = themeVariant(svg, 'light');
  for (const v of [dark, light]) {
    assert.ok(!v.includes('prefers-color-scheme'));
    assert.match(v, /^<svg[\s\S]*<\/svg>\s*$/);
  }
  assert.ok(dark.includes('--card: #101318'));
  assert.ok(light.includes('--card: #ffffff') && !light.includes('#101318'));
  assert.throws(() => themeVariant('<svg></svg>', 'dark'));
});

test('every card escapes its text, stops for reduced motion and rejects unknown art', () => {
  for (const card of CARD_KEYS) {
    const svg = cardSvg({ card, name: 'A & <B>', summary: 's' });
    assert.ok(svg.includes('A &amp; &lt;B&gt;') && !svg.includes('<B>'));
    assert.ok(svg.includes('prefers-reduced-motion: reduce'));
    assert.ok(svg.includes('>Source</text>'));
    // Every animation that is used is also defined, and vice versa.
    const defined = new Set([...svg.matchAll(/@keyframes (\S+)/g)].map(m => m[1]));
    const used = new Set([...svg.matchAll(/animation: (?!none)(\S+)/g)].map(m => m[1]));
    assert.deepEqual([...used].sort(), [...defined].sort(), card);
  }
  assert.throws(() => cardSvg({ card: 'nope', name: 'n', summary: 's' }), /Unknown card/);
});

test('a malformed token is refused without appearing in the error', async () => {
  for (const token of ['SECRET\nx', 'SECRET x', 'SECRET\u2019']) {
    for (const call of [fetchContributions('u', token), listOpenIssues('u/r', token)]) {
      await assert.rejects(call, e => /malformed/.test(e.message) && !e.message.includes('SECRET'));
    }
  }
});

test('summariseWeeks adds up each week, including a partial one', () => {
  const day = (date, contributionCount) => ({ date, contributionCount });
  assert.deepEqual(
    summariseWeeks([{ contributionDays: [day('2026-01-04', 1), day('2026-01-05', 4)] }, { contributionDays: [day('2026-01-11', 0)] }]),
    [{ start: '2026-01-04', count: 5 }, { start: '2026-01-11', count: 0 }],
  );
});

test('skyline heights are proportional and it copes with no activity', () => {
  const week = (i, count) => ({ start: `2026-0${1 + Math.floor(i / 4)}-0${1 + (i % 4)}`, count });
  const heights = svg => [...svg.matchAll(/height="(\d+)" class="(?:teal|line)"\/>(?=<rect|<\/g>)/g)].map(m => Number(m[1]));
  const svg = skylineSvg({ total: 1500, weeks: [...Array(30)].map((_, i) => week(i, i === 29 ? 100 : i === 28 ? 50 : 0)) });
  const drawn = heights(svg);
  assert.equal(drawn.length, 26);
  assert.equal(drawn.at(-1), drawn.at(-2) * 2);
  assert.ok(svg.includes('1,500'));
  assert.doesNotMatch(skylineSvg({ total: 0, weeks: [week(0, 0)] }), /NaN|Infinity/);
});

test('slots: replace and read', () => {
  const doc = 'x\n<!-- A:START -->\nold\n<!-- A:END -->';
  assert.equal(readSlot(replaceSlot(doc, 'A', 'new $& $1'), 'A'), 'new $& $1');
  assert.throws(() => replaceSlot(doc, 'MISSING', 'x'));
});

test('validateProjects rejects bad entries', () => {
  const ok = { name: 'n', repo: 'o/r', summary: 's' };
  assert.doesNotThrow(() => validateProjects([ok]));
  assert.throws(() => validateProjects([{ ...ok, summary: '' }]), /summary/);
  assert.throws(() => validateProjects([{ ...ok, repo: 'bad' }]), /slug/);
  assert.throws(() => validateProjects([{ ...ok, demo: 'http://x' }]), /https/);
  assert.throws(() => validateProjects({}), /array/);
});

test('projects: cards link to the demo or else the repo, the rest become a list', () => {
  const out = renderProjects([
    { name: 'A', repo: 'o/a', demo: 'https://a.dev', summary: 'Does a', card: 'jarvis' },
    { name: 'B', repo: 'o/b', summary: 'Does "b"', card: 'mini-redis' },
    { name: 'C', repo: 'o/c', summary: 'x | y' },
  ]);
  assert.match(out, /<a href="https:\/\/a\.dev"><picture>.*card-jarvis-dark\.svg/);
  assert.match(out, /<a href="https:\/\/github\.com\/o\/b"><picture>.*alt="B: Does &quot;b&quot;\. Open the source\."/);
  assert.ok(out.includes('Source for the demos above: [A](https://github.com/o/a)'));
  assert.ok(out.includes('- **[C](https://github.com/o/c)**: x | y'));
});

test('renderFocus is a sentence, or nothing when status is missing', () => {
  assert.equal(renderFocus({ project: 'p', url: 'https://x', focus: 'Shipping it' }), 'Currently building **[p](https://x)**. Shipping it.');
  assert.equal(renderFocus(null), '');
});

test('README is in sync with the data files', () => {
  const readme = read('README.md');
  const hint = 'README is stale: run `npm run sync` to regenerate it';
  assert.equal(readSlot(readme, 'PROJECTS'), renderProjects(JSON.parse(read('data/projects.json'))), hint);
  assert.equal(readSlot(readme, 'ARTICLES'), renderArticles(JSON.parse(read('data/articles.json'))), hint);
});

test("the README's banner alt text matches what the banner says", () => {
  const label = read('assets/hero-dark.svg').match(/aria-label="([^"]*)"/)[1];
  assert.ok(read('README.md').includes(`alt="${label}"`));
});

test('link classification', () => {
  assert.equal(classify({ status: 200 }), 'ok');
  assert.equal(classify({ status: 303 }), 'ok');
  assert.equal(classify({ status: 404 }), 'fail');
  assert.equal(classify({ status: 503 }), 'fail');
  assert.equal(classify({ error: 'timeout' }), 'fail');
  assert.equal(classify({ status: 403 }), 'unknown');
  assert.equal(classify({ status: 429 }), 'unknown');
});

test('link health: counts consecutive failures, unknown keeps count, ok clears', () => {
  const links = collectLinks([{ name: 'p', demo: 'https://p.dev' }, { name: 'q' }], [{ title: 'T', url: 'https://g/a#x' }]);
  assert.deepEqual(links.map(l => l.id), ['demo:p', 'article:https://g/a#x']);
  const l = links[0];
  let s = updateHealth({}, [{ ...l, status: 404 }], 't1');
  s = updateHealth(s, [{ ...l, status: 429 }], 't2');
  s = updateHealth(s, [{ ...l, error: 'timeout' }], 't3');
  assert.equal(s['demo:p'].failures, 2);
  assert.equal(s['demo:p'].since, 't1');
  assert.equal(s['demo:p'].lastError, 'timeout');
  assert.deepEqual(updateHealth(s, [{ ...l, status: 200 }]), {});
});

test('link health: issues open at threshold and close on recovery', () => {
  const entry = { label: 'p live demo', url: 'https://p.dev', failures: ALERT_THRESHOLD, since: 't', lastError: 'HTTP 404' };
  const title = issueTitle(entry);
  const plan = planIssues({ 'demo:p': entry }, [{ number: 1, title: 'unrelated' }]);
  assert.deepEqual(plan.toOpen.map(i => i.title), [title]);
  assert.equal(plan.toOpen[0].body.split('\n')[2], '- URL: https://p.dev');
  assert.equal(plan.toClose.length, 0);
  assert.equal(planIssues({ 'demo:p': entry }, [{ number: 2, title }]).toOpen.length, 0);
  assert.equal(planIssues({ 'demo:p': { ...entry, failures: 1 } }, []).toOpen.length, 0);
  assert.deepEqual(planIssues({}, [{ number: 2, title }, { number: 3, title: 'other' }]).toClose.map(i => i.number), [2]);
});
