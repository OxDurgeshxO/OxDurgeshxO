# Rollback runbook: profile engine overhaul (2026-12-08)

**Rollback anchor:** `9e34184` is the last commit on `main` before the overhaul.
It stays in `main`'s history permanently, so it is always available.

Both options below add a new commit on top of `main`. Neither rewrites history
or needs a force-push, and both can themselves be undone with `git revert`.

Pause the scheduled sync first so it doesn't push while you roll back:
GitHub → Actions → *Sync Profile README* → **⋯** → *Disable workflow*.
Re-enable it once you're done.

## Option A: full rollback (exact pre-overhaul state)

```bash
git checkout main && git pull origin main
```

```bash
git restore --source=9e34184 --staged --worktree -- :/
```

```bash
git commit -m "revert(profile): roll back engine overhaul to 9e34184"
```

```bash
git push origin main
```

`git restore --source` also deletes files that didn't exist at the anchor
(`scripts/lib/`, `tests/`, the `*-dark.svg` / `*-light.svg` cards, this file).

> ⚠️ This also brings back the old workflow, which commits **as you** every
> 6 hours and inflates your contribution count and streak. Prefer Option B
> unless the new workflow itself is the problem.

## Option B: roll back everything except the authorship fix (recommended)

Run Option A's first two commands, then restore only the new workflow file
(it is self-contained and commits as `github-actions[bot]`):

```bash
git restore --source=origin/main --staged --worktree -- .github/workflows/update-profile.yml
```

The new workflow calls `npm run test:unit`, which the old `package.json`
doesn't have. Remove the workflow's *Unit tests* step (the two lines starting
`- name: Unit tests`), then:

```bash
git add .github/workflows/update-profile.yml
```

```bash
git commit -m "revert(profile): roll back engine overhaul, keep bot commit author"
```

```bash
git push origin main
```

## Verify after either option

```bash
npm test
```

Then run the workflow once by hand (Actions → *Sync Profile README* → *Run
workflow*) and check that the README renders on your profile page.

## What the overhaul changed (for reference)

- Workflow commits as `github-actions[bot]`, has a concurrency group, retries pushes properly, uses pinned action SHAs.
- README is only rewritten when content or stats change, so idle runs make no commit.
- Script split into `scripts/lib/` (escape, streaks, svg, render, github) with unit tests in `tests/`.
- Stats cards and the banner come in `-dark` / `-light` variants shown via `<picture>`, so they follow the viewer's GitHub theme.
- Activity feed: correct PR links, handles trimmed Events API payloads, puts real work ahead of stars, and keeps the previous entries when the API fails.
- Stats skip forked repos, page through all repos, and label past-year metrics as past year.

## Content pass (focus, featured MCP project, competencies, table badges)

This was one self-contained commit (message starts `content(profile): feature MCP work`).
Revert just that commit:

```bash
git revert --no-edit $(git log --format=%h --grep='content(profile): feature MCP work' -1 origin/main)
```

```bash
git push origin main
```
