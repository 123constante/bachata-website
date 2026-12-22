# Handover: cancelled-night (Make it live again: pick which events come back)

Ticket dt_1d60e47a319a. Branch `claude/cancelled-night`, PR #3556 (opened by the bot on push).

## Done
- Brief points 1-10 built in the 7 brief files. Cases covered: 14 / 14 (all, some, none, long, read, noreason, unread, part, fail, saving, one, onefail, done, undofail), each one by a test in `liveAgain.test.tsx` on the real EveryBody with the real useSaveNow/useV2Save runner.
- Failing test first: on the unfixed code 14 of 17 failed (the 3 one-date tests passed, as expected).
- tsc run on the final branch head: 0 errors in branch files (0 errors in the whole repo).

## Left / next steps (owner)
- PR body: this worker may not use `gh api`, so the bot's TO FILL body is still on PR #3556. Paste the body below (both local checkers exit 0 on it).
- Preview URL: not read (needs gh api or the Vercel token); take it from the PR's Vercel check.
- PR checks per job: not read, for the same reason.
- Two existing tests changed outside the Files list (r8Screens, everyStatus); the reasons are in the body.

## PR body (validated locally)

## What
"Make it live again" on a weekly run whose coming nights are all cancelled no longer silently brings back a night the organiser cancelled on its own earlier. With two or more cancelled coming dates it opens **Which events?** (approved mockup, prototype/cancelled-night): every date ticked, each row with that date's own cancel reason; unticked dates stay cancelled. No database change, no flag. Bringing back sends no message to dancers.

- One coming cancelled date: no list, it comes back at once as before (one send only; Undo only when its reason was read).
- Reasons are read per date (`fetchDateDetail` with `dateDetailQueryKey`, up to 53). While any read is pending the button is disabled with "Reading reasons…". A failed read shows "Reason could not be read" and saving is still allowed. No reason shows "No reason given". Tick all / Untick all; 0 ticked disables the button with "Tick at least one event."; Close and the scrim save nothing.
- While saving: "Saving…"; ticks, Tick all, Close and the scrim are locked (Sheet `locked`); a double tap sends once.
- Undo re-cancels only the returned dates, each with its own reason. No Undo when a returned date has no reason or an unread reason, or after a part-way save. A failed Undo says "Could not undo. Check your dates." (new `undoFailedText` option on saveNow; other callers keep their text).
- Part-way stop: the sheet stays open (the run now reads Live) and lists only the dates still cancelled, at their refetched versions, with "Brought back N of M events…". Retry goes through the same useV2Save hold: landed steps are skipped, the failed step keeps its idempotency key (stepSig has no version) and sends the refetched version. Tested on the real component.
- A failure with nothing landed keeps the sheet and its ticks, error in the sheet. A one-date failure still shows under the card.

## Tests changed outside the Files list
- `r8Screens.test.tsx`: the `partialNightsWords` "brought back" row now reads "events" (the brief asks for "events" for brought back only; cancel wording keeps "nights"). The 2-night part-way test now taps through the sheet and finds the words in the sheet, because 2+ nights now open the pick list instead of saving straight away.
- `everyStatus.test.tsx`: the "live again uncancels each" test now taps Bring back in the sheet before checking the same steps and label. It also mocks `fetchDateDetail` (no other test in the file reads it).

## Verified on real data
- Shapes surveyed: prod shapes from the brief (read 2026-12-22): 42 cancelled coming dates, 36 with no reason, 0 with a reason no longer offered, up to 53 coming dates in one series. The tests cover each: no-reason rows (no Undo), mixed reasons, unread reason, 53 rows, past cancelled date excluded, today included. I did not run a fresh SELECT this session.
- Checks run: liveAgain.test.tsx 17/17 (14 failed on the unfixed code first, the 3 one-date tests passed there); full organiser vitest subtree (610 files) green after the 2 updated tests; tsc --noEmit -p . 0 errors; check:mojibake ok; check-knip 557/557 no new; /code-review low: no findings; npm run lint: 32/40 green, and the 8 red links (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, years-dancing-formatter + self-test, wallclock-brand, journey-grid) fail the same way on origin/main in this sandbox.
- NOT verified: the full `npm run test:unit` hit the 10-minute sandbox limit; e2e smoke / P3 specs were not run locally; no signed-in walk on a real prod event (no writes allowed); PR checks per job not read (gh api is off-limits for this worker).

## Phone QA
- Sizes checked: 390x844 and 320x640, real LiveAgainSheet with the P3 theme (root font 13.5px)
- Walked: 4 rows, 53 rows (sheet scrolls and the Bring back button stays on screen at 390 and 320), reading, unread, no reason, part-way error, saving; no element goes past the right edge at 320; tap targets 44px (links, button), rows 58px
- Not verified: the walk mounted the sheet alone, not inside the signed-in editor page; no real phone

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDWQC7nozm8YHrJHxf
