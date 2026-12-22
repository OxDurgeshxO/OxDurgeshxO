const API = 'https://api.github.com';

function headers(token, extra = {}) {
  // fetch quotes an invalid header in its error, which would put the token in the log.
  if (token && !/^[\x21-\x7e]+$/.test(token)) throw new Error('GITHUB_TOKEN is malformed (it contains spaces, line breaks or non-ASCII characters)');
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

const CONTRIBUTIONS_QUERY = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { contributionCount date } }
        }
      }
    }
  }`;

/** The past year's contribution total and a count per calendar week, oldest first. */
export async function fetchContributions(login, token) {
  const { user } = await graphql(CONTRIBUTIONS_QUERY, { login }, token);
  if (!user) throw new Error(`GitHub user '${login}' not found`);
  const { totalContributions, weeks } = user.contributionsCollection.contributionCalendar;
  return { total: totalContributions, weeks: summariseWeeks(weeks) };
}

export const summariseWeeks = weeks => weeks.map(({ contributionDays: days }) => ({
  start: days[0].date,
  count: days.reduce((sum, d) => sum + d.contributionCount, 0),
}));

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
