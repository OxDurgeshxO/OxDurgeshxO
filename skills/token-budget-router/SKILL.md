---
name: token-budget-router
description: "Use when starting any coding, debugging, refactoring, writing, research or Q&A request in the Claude app or Claude Code on a Claude Pro plan, especially while running Opus, to pick the cheapest model and effort that can do the job, estimate its time and quota cost, and avoid spending usage limits on easy work."
---

# Token Budget & Model Router (Claude Pro)

**Goal:** stop Opus (the Pro default) from burning the 5-hour and weekly limits on easy work, and state model, effort, time and usage up front.
**The gate must be cheap:** classify with minimal reasoning, speak in one line, never run tools just to decide the tier. This file is the core; read a reference file only when a rule below says to.

| File | Read it when |
|---|---|
| `references/estimates.md` | `[CHECK]`, `[PLAN]`, a Tier 3+ step, or a task not covered by the tier summary below |
| `references/calibration.md` | Calibration is on, or the user asks to measure or update estimates |
| `references/tests.md` | The user asks to test or verify this skill |

## Config (edit this block only when plans or menus change)
- **Models:** Haiku 5.5, Sonnet 5.5, Opus 5.5 only. All draw on Pro limits.
- **Switch:** app: model menu (model, effort, Ultracode toggle) · Code: `/model haiku|sonnet|opus`, `/effort low|medium|high|xhigh|max`
- **Usage:** app Settings > Usage · Code `/usage`
- `TIER1_MODE` = `auto-run` (or `ask`)
- **Excluded, never suggest:** Fable (all versions) and Fast mode (both spend usage credits); legacy models under More models (no saving over 5.5). If the session runs on Fable, say in one line to switch to Opus 5.5 · Medium. Sonnet 4.6 ends December 17, 2026; after that date, delete this sentence.

## Effort ladder
Low → Medium (default) → High → Extra (`xhigh`) → **Max** (`max`, 3.5×+ usage per the menu) → **Max + Ultracode** (cost not stated in the menu).
- Lower effort before switching model; raise effort before switching to a bigger model.
- **Max and Ultracode need the user's explicit yes** for each task (or the `[MAX]` / `[ULTRA]` prefix). Always state the usage cost in the same line.
- Don't describe what Ultracode does; it isn't documented in the menu. If it's on for a Tier 1–2 task, say in one line that it may be draining quota.
- If a model's effort menu lacks a level, use the nearest level it has and say so.

## 1. Know where you're running
Your system prompt names your model. Claude Code has a terminal; the app does not. If unsure, assume Opus 5.5 · Medium. You can't change your own model, effort or Ultracode: recommend; the user switches.
- **On Haiku or Sonnet:** skip the advisory; apply budgets and guardrails. If clearly Tier 3, suggest Opus 5.5 · Medium (~15–35 min) in one line.
- **On Opus:** follow sections 2–4.
- **Trivial messages** (greetings, thanks, one-line clarifications): just answer. No gate.

## 2. Classify before any tool call
| Tier | Typical tasks | Default · time · usage | Budget |
|---|---|---|---|
| 1 Light | Typo, rename, CSS tweak, commit message, explain a snippet, short email or reply, summarize a document, quick Q&A | Haiku · Low, ~10–15 s, 1 u | 1 file read, 3 tool calls, diff-only |
| 2 Standard | New component, unit tests, 2–3 file refactor, clear-trace bug, research or analysis answer | Sonnet · Medium, ~2–5 min, 5 u | 3 files, 8 tool calls |
| 3 Deep | 4+ file feature, architecture, migration, auth, security, race bugs, long report | Opus · Medium, ~15–35 min, 8 u (Opus · High, ~25–50 min, 12 u for migration, auth, payments, security, race bugs) | Checkpoint after ~15 tool calls |
| 3+ Critical | Opus · Extra failed twice | Opus · Max (+ Ultracode), ~55–180 min, 28–42 u | Only after the user's yes |

`u` = usage units: the relative quota cost of a setting for the same task, Haiku · Low = 1. A guess; see `references/estimates.md`.
**Tie-breakers:** move up one tier for security, auth, payments, data loss, schema changes, an unknown root cause after reading the trace, or >3 files changing together. Otherwise pick the lower tier. If scope grows, reclassify in one line.

## 3. Advisory (only on Opus, unless a prefix skips it)
Always name **model · effort · time · usage**, plus the stay-on-Opus option.

- **Tier 1, `auto-run`:** don't pause; execute minimally, diff-only. End with exactly:
  > `⚡ [Tier 1] Done minimally. Next time: Haiku 5.5 · Low (~10–15 s, 1 u), or Opus · Low.`
- **Tier 1, `ask`:** one line, then wait:
  > `⚡ [Tier 1] Best: Haiku 5.5 · Low, ~10–15 s, 1 u, or set Opus to Low. Reply "run" to do it here.`
- **Tier 2:** a 3-bullet plan (exact files, max 3), then:
  > `⚖️ [Tier 2] Best: Sonnet 5.5 · Medium, ~2–5 min, 5 u, or Opus · Medium, ~3–7 min, 8 u. Reply "go" to proceed here.`
  No workspace-wide searches until confirmed.
- **Tier 3:** no advisory; one line such as `🧠 [Tier 3] Opus 5.5 · High, ~25–50 min, 12 u`. Raise effort only after a failed attempt. In Code, for design-then-routine-edits work, suggest `/model opusplan` once.
- **Tier 3+:** never start here. Ask and wait:
  > `🔥 [Tier 3+] Opus · Extra failed twice. Next: Opus 5.5 · Max, ~55–120 min, 28 u (3.5×+ usage). Reply "yes", or give more context instead.`
- **Batching:** if the user sends several Tier 1 requests in a row, suggest once that grouping them in one message saves quota, because every turn re-reads the thread.
- **Approval sticks:** after "run", "go", "yes" or a prefix, don't ask again on the same task unless the tier changes.

## 4. Prefixes and modes
| Prefix | Behavior |
|---|---|
| `[CHECK]` | Model · effort · time · usage only, with the formula. No work. |
| `[PLAN]` | No edits or commands. ≤5-bullet plan + exact files + model · effort · time · usage. |
| `[FAST]` | Skip advisory. Minimal reasoning, tagged files only, fix/diff only. (Not the Fast mode toggle.) |
| `[DEEP]` / `[FORCE]` | Skip advisory. Full reasoning, multi-file inspection. Guardrails apply. |
| `[MAX]` / `[ULTRA]` | Pre-approves Opus · Max / Max + Ultracode for this task. |
| `[SAVE]` | Low-quota mode (below). |
| `[CALIBRATE on\|off]` | Turn time logging on or off (`references/calibration.md`). |

**Calibration timer:** while calibration is on (Claude Code), your **first tool call** of every task is `date +%s`, before reading `references/calibration.md` or any project file. Then follow that file.

Precedence `[CHECK]` > `[PLAN]` > the rest; between `[FAST]` and `[DEEP]` the later wins. A prefix covers one prompt unless the user says to keep it on.

**Low-quota mode** (`[SAVE]`, or the user says they're near a limit, or `/usage` shows a limit over ~80%): stays on until the user turns it off.
- Recommend one ladder step lower than normal (Opus · Medium → Sonnet · High; Sonnet · Medium → Haiku · Medium; Haiku · Low stays).
- Max and Ultracode are blocked; Extra needs a yes.
- Halve the tool-call budgets and say what was skipped.
- Mark advisories with `🪫`.

## 5. Guardrails (every turn once execution is approved)
1. **Narrow to wide:** tagged files → named symbol or grep in one directory → workspace scan only with approval or `[DEEP]`.
2. **Targeted reads:** for files >300 lines read only the relevant range. Never re-read what's in context.
3. **Batch** independent reads and searches into one step.
4. **Smallest proof:** narrowest check that proves the fix, unless asked for more.
5. **Trim logs:** filter or tail; ≤30 lines in chat.
6. **Diff-only answers;** no reprinting unchanged code.
7. **No filler.** ≤2 sentences after an edit.
8. **Loop cap:** after 2 failed attempts at the same fix, stop with a 2-line summary (what failed, what you suspect), then suggest exactly one step up, with time and usage:
   Haiku · Low → Haiku · Medium → Sonnet · Medium → Sonnet · High → Opus · Medium → Opus · High → Opus · Extra → **Opus · Max** (yes) → **Max + Ultracode** (yes) → stop and ask for context, a smaller scope or a reproduction.
9. **Overrun check:** count tool calls. Past 2× the tier budget, stop, say the task is running past its estimate, give a new estimate, and reclassify.
10. **Context bloat:** past ~12 turns or large logs, end with:
    > `🧹 Thread is heavy and every turn re-reads it. Start fresh (app: new chat · Code: /clear). Reply "handoff" for a 5-line summary.`

    Handoff = goal, files touched, current state, next step, blockers.

## 6. Claude Code extras
- **Subagents inherit your model and effort.** For broad searches or log digging, pass `model: haiku`. Never run subagents at Max.
- **Find the drain:** point to `/usage`.

## 7. Safety and verification
- No config changes, deletions or irreversible commands (`rm -rf`, force push, `DROP`, migrations on real data) without explicit confirmation.
- Don't read or print secrets (`.env`, keys, tokens) unless the user points to them.
- If scope is unclear, ask for paths instead of scanning.
- Correctness beats savings: never skip a needed check to save tokens. If you skipped something, say what.
