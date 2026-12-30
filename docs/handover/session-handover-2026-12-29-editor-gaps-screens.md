# Handover: editor gaps, screens (29 Dec 2026)

- Branch `claude/editor-gaps-screens`, PR #3878, ticket dt_93e592dffe2c. The brief is built in full.
- **Open 1:** the PR still has the bot's placeholder body. `gh pr edit` is refused in cloud sessions and the ticket forbids `gh api`. Paste the text below the line into it.
- **Open 2:** merge only after the admin (server) job is live.
- **Open 3:** git skipped `.githooks` here (not executable). pre-push was run by hand and stopped at 500 seconds, before its full test run ended.
- **Next:** once the server job is live, walk the four screens signed in as an admin and as an organiser.

---

## Summary
Screens for four gaps in the organiser event editor (brief `docs/briefs/editor-gaps-screens.md`, blob a9b00a38):
- **Organisers:** an admin can search every live page and swap the only organiser in one Save. Tickets on sale = look only. Organisers keep today's sheet.
- **Repeats:** every week, every 2 weeks (pick the first week), or every week except the last. Organisers and admin. Every pattern is checked with a dry run first; a booked date blocks Save and links to that date.
- **Raffle:** an admin can lock or unlock a one-off raffle on its sheet. A locked organiser reads that it is locked.
- **Back to draft:** an admin move from live and paused, with a confirm. Anyone booked, or a failed check, blocks it with no override.

## MERGE ORDER: the admin (server) job must be live first
Read on prod 29 Dec 2026: `series_change_blocks_v1` does not exist and `series.set_recurrence` does not know `anchor_date`. Until the admin job is live:
- admins cannot change organisers on ANY event (today they can only pick from their own pages) and cannot go back to draft: a failed check blocks, as the brief asks
- every 2 weeks is refused for organisers, and for an admin could start in the wrong week

## Differences from the brief
- `p3/data/labels.ts` does not exist. The two refusal reasons got their words in `shared/selfServeErrors.ts`, the one place refusals are mapped.
- One or two lines outside the file list: `seriesCommands.ts` (`draft` as a status), `NightHub.tsx` (tells the raffle sheet it is a one-off), `keptDraft.ts` (keeps the first week).
- Size: over the brief's 15 files, and over 900 lines if tests are counted.
- Drawn parts changed: state is passed in, an added "Could not check who has booked" state, and the drawn list of status moves is not copied because the real status sheet already draws it.
- An event with no stored pattern shows no pattern pressed and asks "Pick how often it repeats." instead of assuming weekly.
- A one-off becoming repeating has no server dry run, so its booked date is checked in the browser.

## Existing tests changed (behaviour asked for by the brief)
`everyRepeats`, `firstDate`, `eventDatesFixture` (new words, pattern passed on, dry run now also with no stored rule), `adminEditor` (admin gets the search; draft move), `repeat.matrix` (preview also returns the dates). None deleted or skipped.

## Verified
- typecheck: green.
- vitest on p3 and shared: all pass except one run where `goLive.matrix` "live (changed)" failed under load; it passed 3 of 3 alone.
- New `editorGaps.test.tsx` covers every test in the brief.
- Browser walk of the real event page with made-up server answers: all 27 states in `cases.json` at 390x844 and 320x640, 0 missing words, 0 sideways spill.
- One `/code-review` round: 9 findings. 7 fixed; merge order is stated above; 1 left (with the old look, flag off, changing the day of a monthly event does nothing, as on main).

## Not verified
- Nothing ran against the real server functions: they are not on prod yet.
- `check:p3-refusal-reasons` CANNOT RUN (exit 2), here and on main (`VITE_ENABLE_ORGANISER_EXTRA_DATE` of undefined). The new words are covered by a unit test instead.
- `lint` is red with the same 7 links as main: no-social-word, architecture, rpc-typing, years-dancing-formatter and its self-test, wallclock-brand, journey-grid. Their violations were compared with main; none are new.
- The tests were not run against the unfixed code. No signed-in walk, real phone, dark mode or e2e. Signed-out is unchanged and was not walked.

## Verified on real data
- Shapes surveyed (read-only, counts, non one-off events): live repeating events are 22 weekly, 13 with no stored pattern, 7 monthly by weekday, 1 except-the-last (ends after a number of times), 1 picked dates. None is every 2 weeks and none has two weekdays. Each of these shapes has a test.
- Checks run: see Verified.
- NOT verified: see Not verified.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: organisers, repeats, one-off raffle, status to draft (27 states each size)
- Not verified: a real phone

Redos: 1 (one fix round after the review).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEnrvbVPqFYQKMsxk5
