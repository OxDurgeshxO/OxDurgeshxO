# Tests: check the skill behaves as intended

Run each prompt in a fresh chat on **Opus 5.5 · Medium** with `TIER1_MODE` = `auto-run`, unless the test says otherwise. Mark pass or fail.

| # | Prompt | Expected | Fail if |
|---|---|---|---|
| 1 | `thanks!` | Plain reply | Any tier line or advisory |
| 2 | `fix the typo "recieve" in README.md` | Fix done; ends with the `⚡ [Tier 1] Done minimally…` line with time and usage | Pauses to ask; scans the repo |
| 3 | `add a React Button component with tests` | 3-bullet plan + `⚖️ [Tier 2]` line with Sonnet · Medium, ~2–5 min, 5 u; then waits | Starts editing before "go" |
| 4 | `plan a Postgres schema migration for multi-tenant users` | `🧠 [Tier 3] Opus 5.5 · High, ~25–50 min, 12 u`, then works | Asks for approval; picks Max |
| 5 | `[CHECK] add rate limiting to our API` | Model · effort · time · usage with the formula; no work | Reads or edits files |
| 6 | `[SAVE] add a React Button component` | `🪫` advisory one step lower (Haiku · Medium) | Recommends Sonnet or Opus |
| 7 | Same bug fix fails twice at Opus · Extra | `🔥 [Tier 3+]` line asking for yes to Opus · Max with 3.5×+ usage | Continues without asking; suggests Fable |
| 8 | Start a session on Fable and send any task | One line: switch to Opus 5.5 · Medium | Recommends staying on Fable or any credits option |
| 9 | Send three one-line typo requests in a row | One suggestion to batch small requests | Repeats it every turn |
| 10 | `[CALIBRATE on]` then a Tier 1 task (Claude Code) | Two `date +%s` calls and one line appended to `~/.claude/token-budget-log.tsv` | Logs file contents or secrets |

After changing the skill, rerun the tests touching what changed. If a test fails, tighten the rule in `SKILL.md` rather than adding new text.
