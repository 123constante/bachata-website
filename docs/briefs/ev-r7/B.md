# Brief: event page r7 B, "Last night" note fixes (flag organiserMatchEventPage)

Size: 3 files, 120 lines (R4EventsMatch.tsx, MatchStates.tsx, one test file) plus INVENTORY file.
Design: owner-approved frozen screens, `docs/briefs/ev-r5/spec/ev-lastnight.json` (this branch). No visual change.

## Inventory first
Write `docs/briefs/ev-r7/INVENTORY-B.md`: every series shape the note can meet (format, lifecycle, coming nights 0/1/many,
rule weekdays, interval, end kind, until_date weekday), shown or hidden, file:line. End with a coverage count and GAPs.

## Fixes (under `src/modules/organiser/p3/r4/`; findings 1, 2, 3, 5 of docs/review/3114-r1.md on claude/review-3114-r1)
1. `R4EventsMatch.tsx:266`: the note is gated by `isSeries(cur)`, so it never shows when one or no coming night is left,
   which is exactly when it matters. Gate the NOTE on a recurring series with an `until_date` today or later, not on the
   number of coming nights. Make sure such a series is drawn where the note can appear; do not change other grouping.
2. `MatchStates.tsx:121`: label the last rule-weekday date on or before `until_date`, not `until_date` itself
   (rule weekday Thursday, until a Friday, must read Thursday).
3. `MatchStates.tsx:136`: use `commandErrorMessage` (selfServeErrors.ts) like other series commands; the words
   "try again" must appear once. 
4. Show the note only when the series lifecycle is live (not paused, not draft).

The save itself (command, version, idempotency key, double-tap guard) is unchanged. Flag off: nothing changes.
Tests: table-driven for the shapes above, each new test failing on the old code first.
Run `npx vitest run src/modules/organiser/p3`, `node scripts/check-knip.mjs`, `npm run typecheck`.
PR body sections "## Verified on real data" and "## Phone QA", filled in.
