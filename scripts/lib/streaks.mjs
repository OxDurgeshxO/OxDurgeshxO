/**
 * Compute contribution totals and streaks from GitHub contribution-calendar days.
 * Dates are YYYY-MM-DD strings. `today` is injectable for deterministic tests.
 * A zero-count "today" does not break the current streak (the day isn't over).
 */
export function calculateStreaks(days, today = new Date().toISOString().slice(0, 10)) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

  let total = 0;
  let longestStreak = 0;
  let run = 0;
  for (const day of sorted) {
    total += day.contributionCount;
    run = day.contributionCount > 0 ? run + 1 : 0;
    if (run > longestStreak) longestStreak = run;
  }

  let idx = sorted.length - 1;
  if (idx >= 0 && sorted[idx].contributionCount === 0 && sorted[idx].date === today) idx--;

  let end = idx;
  while (idx >= 0 && sorted[idx].contributionCount > 0) idx--;
  const currentStreak = end - idx;

  return {
    total,
    currentStreak,
    longestStreak,
    currentStreakStart: currentStreak > 0 ? sorted[idx + 1].date : null,
    currentStreakEnd: currentStreak > 0 ? sorted[end].date : null,
  };
}
