# Hunt B81 + B92: a failed read is not "Loading" or "No one found"

Branch `claude/hunt-b81-b92`. Brief: `docs/briefs/BRIEF-hunt-b81-b92.md` on `brief/hunt-b81-b92`.

**PR NOT OPENED:** the task forbids `gh api`, the only way to write to GitHub from this worker.
Open it from the branch with the body below. The Vercel preview URL is on the branch's deployment.

tsc run on 508e423: 0 errors in branch files.
`npm run test:unit`: 17 tests fail in 5 files this branch does not touch (`eventViewCompat`, `latestEvents`,
`occurrenceProgram`, `publicEventPageLineup` contract tests and `integrityCouldNotRun`); not compared with main.

## Left to do
- Open the PR (body below) and watch CI. CI has not run on this branch.
- Not in this PR (outside the five listed files):
  - The inline "Search by name" box used when `organiserPeoplePicker` is off was not checked for the same fault.
  - A night price read the server *refuses* (`ok: false`, `not_allowed` / `invalid_request`) still shows
    read-only fields. It is a refusal, not a failed load, so Try again would not help.
  - `useSeriesTypes` does not report a paused sales summary read; offline pauses the types read too.

## PR body

Title: fix(organiser): a failed price or people read says so, with Try again (B81 B92)

## Summary
- B81: the night price sheet said "Loading" for ever when the Stripe or ticket types read failed, and a failed
  night price read left read-only fields with a button that only closed the sheet. It now says the read
  failed and offers Try again. `useStripe` gains `failed` and `refetch`; existing fields are unchanged.
- B92: the people picker said "No one found" and offered an invite when the search failed or was paused
  offline. All three reads there now say so, offer Try again, and hide the invite row.

## Verified on real data
- Shapes surveyed: read-only, counts only: 6 Stripe account rows (6 connected), 36 ticket types (18 on sale); read the refusal answers of `ticket_night_prices_v1`.
- Checks run: 9 new tests fail on the old code and pass now; organiser P3 vitest; `tsc --noEmit -p .` and `npm run typecheck`; knip; dancer-area isolation; mojibake; eslint on touched files (no errors).
- NOT verified: a real failed request against production; real airplane mode on a phone; GitHub CI. `npm run lint` has failing links, none naming the new tests; they were not compared with main.

## Phone QA
- Sizes checked: 390x844 and 320x844
- Walked: mocked browser walk: price sheet with a failed Stripe read, Try again brings the fields back; teacher picker with a failed search; nothing spills sideways.
- Not verified: the DJ browse list and the matched picker look in a browser (unit tests only); a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAJGcAHUEj4yaGEGaY
