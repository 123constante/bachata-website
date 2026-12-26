# Handover: failed calendar loads (B4, B5, B63)

Brief: `docs/briefs/BRIEF-hunt-failed-calendar.md` on `brief/hunt-failed-calendar`.

## Done in this PR
- **B4**: a failed or no-signal read shows the existing "Try again" notice, never an empty month. One helper,
  `loadFailure` in `src/modules/home-map/cards/RetryNotice.tsx`, used by the Parties and Classes calendar, the day
  sheet, the home Calendar tab, the home feed, and the "this week" lists on `/parties` and `/classes`.
- **B5**: the day sheet opens on the calendar's tab. A tab picked inside it survives stepping days, not closing.

## Not in this PR: B63 (dancer gate), ready as a patch
`check:dancer-area-isolation` (a required check) refuses a PR that changes `src/modules/dancer-app/` together with
the calendar files, and adding a seam is an orchestrator decision. The finished fix is
[`hunt-failed-calendar-b63.patch`](hunt-failed-calendar-b63.patch): the gate plus three test files.

Next step, on a new branch from `main`: `git apply docs/handover/hunt-failed-calendar-b63.patch`, open its own PR,
then delete the patch file. It was run here before being split out: 158 unit tests in the gate, shell and calendar
files passed, and 12 browser checks in `reachability.spec.ts` passed.
It changes three old assertions that pinned "gate error goes to /account"; the brief replaces that behaviour.

## Left for later
- `src/pages/seo/BachataWeekend.tsx` and `BachataWeekday.tsx` read the same query and can still show a false empty
  list if the browser re-reads after London midnight and fails. Outside the brief's file list and its size cap.
- `RetryNotice` is its own chunk: one more first-load request on home, `/tonight`, `/parties` and `/classes`.
  Pinning it in `vite.chunks.ts` would take that back. The bundle budget check is already red on `main`.

## PR text still to paste
PR #3710 was opened by the bot with TO FILL lines. This session could not edit it (`gh pr edit` is refused, and
`gh api` is ruled out by the task). The finished text, which passes both body checks, is
[`hunt-failed-calendar-pr-body.md`](hunt-failed-calendar-pr-body.md).

## Checks
- tsc run on d280af4: 0 errors in branch files.
- Unit suite: 44,086 passed, 17 failed. The same 17 fail on unmodified `main` in this sandbox: 12 live-database
  contract tests and 5 in `integrityCouldNotRun.test.ts`.
- Not run: the e2e smoke suite on this branch, and `/code-review`.
