// Link health: checks live demos and article links each sync, remembers
// consecutive failures in data/link-health.json, and decides when a link has
// been broken long enough to raise (or resolve) a GitHub issue.

export const ALERT_THRESHOLD = 3; // consecutive failed runs (~18h at a 6h schedule)
export const ISSUE_PREFIX = '🔗 Broken link: ';

export function collectLinks(projects, articles = []) {
  return [
    ...projects.filter(p => p.demo).map(p => ({ id: `demo:${p.name}`, label: `${p.name} live demo`, url: p.demo })),
    ...articles.filter(a => a.url).map(a => ({ id: `article:${a.url}`, label: `article "${a.title}"`, url: a.url })),
  ];
}

/**
 * ok: reachable. fail: definitely broken (404/410/5xx, DNS, timeout).
 * unknown: can't tell (auth walls, rate limits, bot blocking) — leaves the count as it was.
 */
export function classify({ status, error }) {
  if (error) return 'fail';
  if (status < 400) return 'ok';
  if (status === 404 || status === 410 || status >= 500) return 'fail';
  return 'unknown';
}

/** Pure state transition. Healthy links are dropped, so an all-green state is `{}`. */
export function updateHealth(prev, results, now = new Date().toISOString()) {
  const next = {};
  for (const r of results) {
    const before = prev[r.id];
    const verdict = classify(r);
    if (verdict === 'ok') continue;
    if (verdict === 'unknown') {
      if (before) next[r.id] = before;
      continue;
    }
    next[r.id] = {
      label: r.label,
      url: r.url,
      failures: (before?.failures ?? 0) + 1,
      since: before?.since ?? now,
      lastError: r.error ?? `HTTP ${r.status}`,
    };
  }
  return next;
}

export const alerting = (state) => Object.values(state).filter(s => s.failures >= ALERT_THRESHOLD);

export function issueTitle(entry) {
  return `${ISSUE_PREFIX}${entry.label}`;
}

export function issueBody(entry) {
  return [
    `The profile sync could not reach **${entry.label}** for ${entry.failures} runs in a row.`,
    '',
    `- URL: ${entry.url}`,
    `- Failing since: ${entry.since}`,
    `- Last error: \`${entry.lastError}\``,
    '',
    'Fix the deployment, or update the link in `data/projects.json` / `data/articles.json`.',
    'This issue closes itself once the link responds again.',
  ].join('\n');
}

/** Which issues to open and close, given the alerting entries and currently open issues. */
export function planIssues(state, openIssues) {
  const wanted = new Map(alerting(state).map(e => [issueTitle(e), e]));
  const open = openIssues.filter(i => i.title.startsWith(ISSUE_PREFIX));
  const openTitles = new Set(open.map(i => i.title));
  return {
    toOpen: [...wanted].filter(([title]) => !openTitles.has(title)).map(([title, entry]) => ({ title, body: issueBody(entry) })),
    toClose: open.filter(i => !wanted.has(i.title)),
  };
}

/** GET each link in parallel (doubles as a keep-alive ping). Never throws. */
export async function checkLinks(links, timeoutMs = 15000) {
  return Promise.all(links.map(async link => {
    try {
      // Don't follow redirects: some hosts (e.g. Streamlit Cloud) bounce through a
      // cookie-based redirect chain that fetch can't complete. A 3xx already
      // proves the deployment is up.
      const res = await fetch(link.url.split('#')[0], {
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'User-Agent': 'profile-readme-sync (link check)' },
      });
      res.body?.cancel().catch(() => {});
      return { ...link, status: res.status };
    } catch (err) {
      const detail = err.name === 'TimeoutError' ? 'timeout' : (err.cause?.code || err.cause?.message || err.message);
      return { ...link, error: detail };
    }
  }));
}
