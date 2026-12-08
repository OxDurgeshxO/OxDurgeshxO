import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { escapeXml, escapeCell, escapeInline, truncate } from '../scripts/lib/escape.mjs';
import { calculateStreaks } from '../scripts/lib/streaks.mjs';
import { themeVariant, generateStatsSvg, generateTopLangsSvg, generateStreakSvg, aggregateLanguages } from '../scripts/lib/svg.mjs';
import {
  readSlot, replaceSlot, withoutTimestamp, renderProjectsTable, renderFocus,
  validateProjects, formatActivity, DEFAULT_FOCUS,
} from '../scripts/lib/render.mjs';

const day = (date, n) => ({ date, contributionCount: n });

test('escapeXml neutralises markup', () => {
  assert.equal(escapeXml(`<a & "b" 'c'>`), '&lt;a &amp; &quot;b&quot; &apos;c&apos;&gt;');
});

test('escapeCell keeps table structure intact', () => {
  assert.equal(escapeCell('a | b\nc <x>'), 'a \\| b c &lt;x&gt;');
  assert.equal(escapeCell('keeps `code`'), 'keeps `code`');
  assert.equal(escapeInline('fix `x` *now* [y]'), 'fix \\`x\\` \\*now\\* \\[y\\]');
  assert.equal(truncate('abcdef', 4), 'abc…');
});

test('streaks: current streak survives an empty today, breaks on gaps', () => {
  const days = [day('2026-01-01', 1), day('2026-01-02', 0), day('2026-01-03', 2), day('2026-01-04', 1), day('2026-01-05', 0)];
  assert.deepEqual(calculateStreaks(days, '2026-01-05'), {
    total: 4, currentStreak: 2, longestStreak: 2, currentStreakStart: '2026-01-03', currentStreakEnd: '2026-01-04',
  });
  assert.equal(calculateStreaks(days, '2026-01-06').currentStreak, 0);
  assert.equal(calculateStreaks([], '2026-01-01').currentStreak, 0);
});

test('streaks: unsorted input and longest run', () => {
  const days = [day('2026-01-03', 1), day('2026-01-01', 1), day('2026-01-02', 1), day('2026-01-04', 0)];
  const r = calculateStreaks(days, '2026-01-05');
  assert.equal(r.longestStreak, 3);
  assert.equal(r.currentStreak, 0);
});

test('themeVariant flattens dark and light palettes', () => {
  const svg = generateStatsSvg({ username: 'u', publicRepos: 1, liveDemos: 2, packages: 3, totalCommits: 4, totalPRs: 5 });
  const dark = themeVariant(svg, 'dark');
  const light = themeVariant(svg, 'light');
  for (const v of [dark, light]) {
    assert.ok(!v.includes('prefers-color-scheme'));
    assert.match(v, /<svg[\s\S]*<\/svg>/);
  }
  assert.ok(dark.includes('--bg: #1a1b27'));
  assert.ok(light.includes('--bg: #f8fafc') && !light.includes('#1a1b27'));
  assert.throws(() => themeVariant('<svg></svg>', 'dark'));
});

test('cards escape untrusted names and label past-year metrics honestly', () => {
  const langs = aggregateLanguages([
    { languages: { edges: [{ size: 30, node: { name: 'C<&>', color: '#fff' } }, { size: 10, node: { name: 'Go', color: null } }] } },
    { languages: { edges: [{ size: 60, node: { name: 'Go', color: null } }] } },
  ]);
  assert.deepEqual(langs.map(l => [l.name, l.size]), [['Go', 70], ['C<&>', 30]]);
  const svg = generateTopLangsSvg(langs);
  assert.ok(svg.includes('C&lt;&amp;&gt;') && svg.includes('70.0%'));
  assert.ok(generateStatsSvg({ username: 'u' }).includes('Commits (Past Year)'));
  const streak = generateStreakSvg({ total: 9, currentStreak: 0, longestStreak: 4 });
  assert.ok(streak.includes('Inactive') && !streak.includes('Days Max'));
});

test('slots: replace, read, and timestamp-insensitive comparison', () => {
  const doc = 'x\n<!-- A:START -->\nold\n<!-- A:END -->\n<!-- LAST_UPDATED:START -->\nt1\n<!-- LAST_UPDATED:END -->';
  const next = replaceSlot(doc, 'A', 'new $& $1');
  assert.equal(readSlot(next, 'A'), 'new $& $1');
  assert.throws(() => replaceSlot(doc, 'MISSING', 'x'));
  assert.equal(withoutTimestamp(doc), withoutTimestamp(replaceSlot(doc, 'LAST_UPDATED', 't2')));
});

test('validateProjects rejects bad entries', () => {
  const ok = { name: 'n', repo: 'o/r', domain: 'd', stack: 's', highlights: 'h' };
  assert.doesNotThrow(() => validateProjects([ok]));
  assert.throws(() => validateProjects([{ ...ok, stack: '' }]), /stack/);
  assert.throws(() => validateProjects([{ ...ok, repo: 'bad' }]), /slug/);
  assert.throws(() => validateProjects([{ ...ok, demo: 'http://x' }]), /https/);
  assert.throws(() => validateProjects({}), /array/);
});

test('projects table escapes pipes and splits featured/others', () => {
  const out = renderProjectsTable([
    { name: 'A', repo: 'o/a', domain: 'x | y', stack: 's', highlights: 'h', featured: true, ciWorkflow: 'ci.yml' },
    { name: 'B', repo: 'o/b', domain: 'd', stack: 's', highlights: 'h' },
  ]);
  assert.ok(out.includes('x \\| y'));
  assert.ok(out.includes('actions/workflows/ci.yml)'));
  assert.ok(out.includes('img.shields.io/github/actions/workflow/status/o/a/ci.yml?label=CI'));
  assert.ok(out.includes('View 1 More Engineering Projects'));
});

test('renderFocus falls back when status is missing', () => {
  assert.ok(renderFocus(null).includes(DEFAULT_FOCUS.project));
});

const ev = (type, repo, payload, created_at = '2026-12-01T10:00:00Z') => ({ type, repo: { name: repo }, payload, created_at });

test('activity: correct PR links, trimmed push payloads, profile repo skipped', () => {
  const out = formatActivity([
    ev('PullRequestEvent', 'u/app', { action: 'opened', number: 7, pull_request: { number: 7 } }, '2026-12-03T00:00:00Z'),
    ev('PushEvent', 'u/app', { ref: 'refs/heads/main', head: 'abc123' }, '2026-12-02T00:00:00Z'),
    ev('PushEvent', 'u/u', { ref: 'refs/heads/main', head: 'zzz' }),
    ev('PullRequestEvent', 'u/app', { action: 'closed', pull_request: { number: 8, merged: false } }),
  ], 'u');
  assert.ok(out.includes('https://github.com/u/app/pull/7'));
  assert.ok(!out.includes('/pulls'));
  assert.ok(out.includes('https://github.com/u/app/commit/abc123') && out.includes('`main`'));
  assert.ok(!out.includes('u/u'));
  assert.ok(!out.includes('#8'));
});

test('activity: stars only fill in, at most one; commit messages are escaped', () => {
  const stars = ['a/1', 'a/2', 'a/3'].map(r => ev('WatchEvent', r, { action: 'started' }));
  const push = ev('PushEvent', 'u/x', { head: 'h', commits: [{ message: 'fix *bold* | pipe\nbody' }] });
  const out = formatActivity([...stars, push], 'u').split('\n');
  assert.equal(out.length, 2);
  assert.equal(out.filter(l => l.includes('Starred')).length, 1);
  assert.ok(out.join('\n').includes('fix \\*bold\\* \\| pipe'));
  assert.equal(formatActivity([], 'u'), '_No recent public activity._');
});

test('README projects slot is in sync with data/projects.json', () => {
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const projects = JSON.parse(fs.readFileSync(new URL('../data/projects.json', import.meta.url), 'utf8'));
  assert.equal(readSlot(readme, 'PROJECTS_TABLE'), renderProjectsTable(projects),
    'README is stale: run `npm run sync` to regenerate it from data/projects.json');
});

import { pushesNeedingMessages } from '../scripts/lib/render.mjs';
import { classify, collectLinks, updateHealth, planIssues, issueTitle, ALERT_THRESHOLD } from '../scripts/lib/links.mjs';

test('pushesNeedingMessages: one per repo/day, skips profile repo and enriched pushes', () => {
  const evs = [
    ev('PushEvent', 'u/a', { head: 'h1' }, '2026-12-02T10:00:00Z'),
    ev('PushEvent', 'u/a', { head: 'h0' }, '2026-12-02T08:00:00Z'),
    ev('PushEvent', 'u/u', { head: 'p' }),
    ev('PushEvent', 'u/b', { head: 'h2', commits: [{ message: 'm' }] }),
    ev('PushEvent', 'u/c', { head: 'h3' }),
  ];
  assert.deepEqual(pushesNeedingMessages(evs, 'u').map(e => e.payload.head), ['h1', 'h3']);
  assert.equal(pushesNeedingMessages(evs, 'u', 1).length, 1);
});

test('enriched push shows its commit message', () => {
  const e = ev('PushEvent', 'u/a', { head: 'abc', ref: 'refs/heads/main' });
  e.payload.commits = [{ message: 'add parser' }];
  assert.ok(formatActivity([e], 'u').includes('*add parser*](https://github.com/u/a/commit/abc)'));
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
  assert.ok(plan.toOpen[0].body.includes('https://p.dev'));
  assert.equal(plan.toClose.length, 0);
  assert.equal(planIssues({ 'demo:p': entry }, [{ number: 2, title }]).toOpen.length, 0);
  assert.equal(planIssues({ 'demo:p': { ...entry, failures: 1 } }, []).toOpen.length, 0);
  assert.deepEqual(planIssues({}, [{ number: 2, title }, { number: 3, title: 'other' }]).toClose.map(i => i.number), [2]);
});
