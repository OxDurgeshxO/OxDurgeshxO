# Calibration: replace guessed times with real ones

Off by default. Turned on with `[CALIBRATE on]`, off with `[CALIBRATE off]`. While it's on, it stays on across tasks in the session.

## Claude Code (has a terminal)
1. Make `date +%s` the **first tool call** of the task, before reading this file further or any project file, and keep the number. Classify in your head first; it needs no tools.
2. When the task is done, run `date +%s` again.
3. Append one tab-separated line to `~/.claude/token-budget-log.tsv` (create it with the header below if missing):
   ```
   date	task	tier	model	effort	ultracode	est_low_s	est_high_s	actual_s	tool_calls
   ```
   Use one short phrase for `task`; no file contents, secrets or personal details.
4. Every 10 new lines, offer once: "Calibration has 10 new tasks; reply 'update' to recompute the factors."

On "update":
- For each model · effort pair with 3 or more lines, compute median(actual_s ÷ tier base).
- Show old vs new factors in a small table, and edit `references/estimates.md` only after the user says yes.
- Recompute the example ranges in `SKILL.md` and `estimates.md` from the new factors.

## Claude app (no terminal)
Ask the user, once at the end of a task, how long it took, and keep a running table in the chat. On "update", show the proposed factor changes for the user to copy into the skill.

## Usage units
Time is easy to measure; usage isn't. If the user reports `/usage` percentages before and after a task, log them in an extra `usage_delta` column and use them the same way to correct the usage weights.

## Cost of calibrating
Two `date` calls and one append per task: a few seconds and negligible tokens. Don't calibrate trivial messages.
