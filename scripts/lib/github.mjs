const API = 'https://api.github.com';

function headers(token, extra = {}) {
  return {
    'User-Agent': 'profile-readme-sync',
    Accept: 'application/vnd.github+json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export async function graphql(query, variables, token, timeoutMs = 15000) {
  const res = await fetch(`${API}/graphql`, {
    method: 'POST',
    headers: headers(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`GraphQL request failed: HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GraphQL error: ${JSON.stringify(json.errors)}`);
  return json.data;
}

const STATS_QUERY = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        totalCommitContributions
        contributionCalendar {
          weeks { contributionDays { contributionCount date } }
        }
      }
      repositoriesContributedTo(first: 1) { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
    }
  }`;

const REPOS_QUERY = `
  query($login: String!, $cursor: String) {
    user(login: $login) {
      repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, isFork: false) {
        pageInfo { hasNextPage endCursor }
        nodes {
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
    }
  }`;

/** Fetch profile stats, every owned non-fork repo (paginated) and the contribution calendar. */
export async function fetchProfileStats(login, token) {
  const { user } = await graphql(STATS_QUERY, { login }, token);
  if (!user) throw new Error(`GitHub user '${login}' not found`);

  const repos = [];
  let cursor = null;
  for (let page = 0; page < 20; page++) {
    const data = await graphql(REPOS_QUERY, { login, cursor }, token);
    const conn = data.user.repositories;
    repos.push(...conn.nodes);
    if (!conn.pageInfo.hasNextPage) break;
    cursor = conn.pageInfo.endCursor;
  }

  const days = user.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);
  return {
    repos,
    days,
    totals: {
      totalStars: repos.reduce((acc, r) => acc + (r.stargazerCount || 0), 0),
      totalCommits: user.contributionsCollection.totalCommitContributions,
      totalPRs: user.pullRequests.totalCount,
      totalIssues: user.issues.totalCount,
      contributedTo: user.repositoriesContributedTo.totalCount,
    },
  };
}

export async function fetchPublicEvents(login, token, timeoutMs = 10000) {
  const res = await fetch(`${API}/users/${encodeURIComponent(login)}/events/public?per_page=100`, {
    headers: headers(token, { 'Cache-Control': 'no-cache' }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Events API responded with HTTP ${res.status}`);
  return res.json();
}

/** Best-effort, parallel keep-alive GETs for hosted demos. Never throws. */
export async function pingDemos(projects, timeoutMs = 10000) {
  const targets = projects.filter(p => p.demo);
  const results = await Promise.allSettled(targets.map(p =>
    fetch(p.demo, { signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': 'profile-readme-sync (demo keepalive)' } })
      .then(res => `  ✓ [HTTP ${res.status}] ${p.name}`)));
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') console.log(r.value);
    else console.warn(`  ⚠ ${targets[i].name}: ${r.reason?.message ?? r.reason}`);
  });
}
