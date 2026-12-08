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
      pullRequests { totalCount }
    }
  }`;

const REPOS_QUERY = `
  query($login: String!, $cursor: String) {
    user(login: $login) {
      repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
    }
  }`;

/** Fetch profile stats, every owned public non-fork repo (paginated) and the contribution calendar. */
export async function fetchProfileStats(login, token) {
  const { user } = await graphql(STATS_QUERY, { login }, token);
  if (!user) throw new Error(`GitHub user '${login}' not found`);

  const repos = [];
  let publicRepos = 0;
  let cursor = null;
  for (let page = 0; page < 20; page++) {
    const data = await graphql(REPOS_QUERY, { login, cursor }, token);
    const conn = data.user.repositories;
    repos.push(...conn.nodes);
    publicRepos = conn.totalCount;
    if (!conn.pageInfo.hasNextPage) break;
    cursor = conn.pageInfo.endCursor;
  }

  const days = user.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);
  return {
    repos,
    days,
    totals: {
      publicRepos,
      totalCommits: user.contributionsCollection.totalCommitContributions,
      totalPRs: user.pullRequests.totalCount,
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

/** First line of a commit's message, or null. Used to enrich trimmed PushEvents. */
export async function fetchCommitMessage(repo, sha, token, timeoutMs = 8000) {
  const res = await fetch(`${API}/repos/${repo}/commits/${encodeURIComponent(sha)}`, {
    headers: headers(token),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json.commit?.message?.split('\n')[0]?.trim() || null;
}

async function rest(method, url, token, body) {
  const res = await fetch(`${API}${url}`, {
    method,
    headers: headers(token, body ? { 'Content-Type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`${method} ${url}: HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
}

export const listOpenIssues = (repo, token) =>
  rest('GET', `/repos/${repo}/issues?state=open&per_page=100`, token).then(items => items.filter(i => !i.pull_request));

export const createIssue = (repo, token, { title, body }) => rest('POST', `/repos/${repo}/issues`, token, { title, body });

export async function resolveIssue(repo, token, number, comment) {
  await rest('POST', `/repos/${repo}/issues/${number}/comments`, token, { body: comment });
  await rest('PATCH', `/repos/${repo}/issues/${number}`, token, { state: 'closed', state_reason: 'completed' });
}
