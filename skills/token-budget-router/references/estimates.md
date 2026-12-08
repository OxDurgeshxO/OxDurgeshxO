# Estimates: model, effort, time and usage per task

All numbers are starting guesses, not measurements. Replace them with real data via `calibration.md`.
Times are Claude's working time; they leave out test and build runs and the user's approval time.
`u` = usage units: the relative quota cost of a setting for the same task, Haiku · Low = 1.

## Task → model · effort · time · usage
| Task | Model · Effort | Est. time | Usage | Stay on Opus instead |
|---|---|---|---|---|
| Greeting, quick fact, one-line answer | Haiku · Low | ~10–15 s | 1 u | Opus · Low (~20–40 s, 5 u) |
| Typo, syntax error, rename, import fix | Haiku · Low | ~10–15 s | 1 u | Opus · Low (~20–40 s, 5 u) |
| CSS / UI tweak, copy change, config value | Haiku · Low | ~10–15 s | 1 u | Opus · Low (~20–40 s, 5 u) |
| Commit message, docstring, small README edit | Haiku · Low | ~10–15 s | 1 u | Opus · Low (~20–40 s, 5 u) |
| Short email, message or reply | Haiku · Low | ~10–15 s | 1 u | Opus · Low (~20–40 s, 5 u) |
| Explain a snippet or an error message | Haiku · Medium | ~10–25 s | 2 u | Opus · Low (~20–40 s, 5 u) |
| Boilerplate, single-function edit | Haiku · Medium | ~10–25 s | 2 u | Opus · Low (~20–40 s, 5 u) |
| Summarize a document or thread | Haiku · Medium | ~10–25 s | 2 u | Opus · Low (~20–40 s, 5 u) |
| New component, endpoint or script | Sonnet · Medium | ~2–5 min | 5 u | Opus · Medium (~3–7 min, 8 u) |
| Unit tests for existing code | Sonnet · Medium | ~2–5 min | 5 u | Opus · Medium (~3–7 min, 8 u) |
| Refactor of 2–3 known files | Sonnet · Medium | ~2–5 min | 5 u | Opus · Medium (~3–7 min, 8 u) |
| Bug with a clear stack trace | Sonnet · Medium | ~2–5 min | 5 u | Opus · Medium (~3–7 min, 8 u) |
| Code review of a small diff, writing docs | Sonnet · Medium | ~2–5 min | 5 u | Opus · Medium (~3–7 min, 8 u) |
| Research or data-analysis answer | Sonnet · Medium | ~2–5 min | 5 u | Opus · Medium (~3–7 min, 8 u) |
| Bug with an unknown root cause | Sonnet · High | ~3–7 min | 7 u | Opus · Medium (~3–7 min, 8 u) |
| Feature spanning 4+ files | Opus · Medium | ~15–35 min | 8 u | — |
| Architecture or system design | Opus · Medium | ~15–35 min | 8 u | — |
| Long report or multi-source write-up | Opus · Medium | ~15–35 min | 8 u | — |
| Migration, schema change, auth, payments | Opus · High | ~25–50 min | 12 u | — |
| Security audit, concurrency or race bug | Opus · High | ~25–50 min | 12 u | — |
| Hardest problems, or Opus · High failed twice | Opus · Extra | ~40–85 min | 20 u | — |
| Critical, Opus · Extra failed twice (yes needed) | Opus · Max | ~55–120 min | 28 u | — |
| Opus · Max failed (yes needed) | Opus · Max + Ultracode | ~85–180 min (unmeasured) | 42 u (unmeasured) | — |

## Time formula
**Est. time = tier base × time factor [× 1.5 Ultracode] + test/build runtime**

Tier base (at Sonnet · Medium): **Tier 1: 30 s · Tier 2: 3 min · Tier 3: 15 min**

Time factor (model × effort):
| | Low | Medium | High | Extra | Max |
|---|---|---|---|---|---|
| Haiku 5.5 | 0.3 | 0.5 | 0.75 | 1.25 | 1.75 |
| Sonnet 5.5 | 0.6 | 1.0 | 1.5 | 2.5 | 3.5 |
| Opus 5.5 | 0.9 | 1.5 | 2.25 | 3.75 | 5.25 |

- Range = estimate ×0.7 to ×1.5, rounded. Minimum ~10 s.
- Add known test or build runtime (for example, "+2 min test suite").
- Add ~30 s per file read beyond the tier's budget.
- Example: migration on Opus · High = 15 min × 2.25 ≈ 34 min → **~25–50 min**.

## Usage formula
**Usage (u) = model weight × effort weight [× 1.5 Ultracode]**

| Model weight | Effort weight |
|---|---|
| Haiku 1 | Low 1.0 |
| Sonnet 3 | Medium 1.6 |
| Opus 5 | High 2.4 |
| | Extra 4.0 |
| | Max 5.6 (3.5× Medium, matching the menu's "3.5× or more usage") |

| | Low | Medium | High | Extra | Max |
|---|---|---|---|---|---|
| Haiku 5.5 | 1 | 1.6 | 2.4 | 4 | 5.6 |
| Sonnet 5.5 | 3 | 4.8 | 7.2 | 12 | 16.8 |
| Opus 5.5 | 5 | 8 | 12 | 20 | 28 |

Round to whole units in chat. Units compare settings for the **same** task; a bigger task costs more in total.

## Placeholders to replace
- **Ultracode ×1.5** (time and usage): the menu doesn't state its cost or behavior. Replace once known, and add a one-line description to the core file.
- **Effort levels per model:** confirm in the app that Haiku and Sonnet show all five levels. If a level is missing, delete its column for that model.
