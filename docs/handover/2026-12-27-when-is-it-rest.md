# Handover: "When is it?" part 3 (create, home, public page, words)

Branch `claude/when-is-it-rest`, brief `docs/briefs/when-is-it-rest.md` on `brief/when-is-it-rest`. It holds `claude/when-is-it-draw` up to 0fd5ce3 (the sheet) and `origin/main`. Ticket dt_0697bbd316fd. **No PR is open**: the brief leaves that to the orchestrator.

## Done
- **Create** (`p3/new/sheetsNameDate.tsx`): the three answers. Done now sends the draft at once (`saveNow` in `useCreateSave.ts`); if it does not land, the sheet stays with "Not saved. Your choices are still here." and Try again. With no event name yet nothing can be sent, so it only closes. `whenKept.ts` keeps unsaved choices over a reload or a sign-in.
- **Home / My events** (`p3/r4/WhenPrompt.tsx`, `WhenPromptSheet.tsx`): one prompt, for the first live repeating event with no scheduled date coming, owners and managers only. It opens `p3/v2/WhenIsItSheet`, loaded on tap.
- **Public page** (`event-page/noComingDate.ts`): one rule for the page, share card and Google data. Live repeating event, `has_coming_date` false, no night asked for, and the server's night is past. The tile says "No date announced yet"; no ticket bar, guest list, share date or Google Event (Google needs a start date).
- **Words**: `has_raffle_entries`; "ask the team" gone for picked dates in `events/schedule.ts`. `REPEAT_WHY.custom` never said it, so it is unchanged.

## Differs from the drawing, on purpose
- The drawn "A saved repeating event cannot go back to one date" line is gone: none of the three answers could show it. One date on an event the server holds as repeating stays repeating with one date, because the server refuses the change to one-off.
- A fifth-week date says "last", not "fifth": that is the rule that gets saved.
- If the only coming night is cancelled, the public page still shows that cancelled night.

## Tests changed, and why
- `oneEventLock`, `newNightSheetsB`: the "One event" and "Pick dates" chips no longer exist. The rule they guard (never send one_off to a repeating row) is still asserted.
- `newNightSheetsB`, `newNightPage`: Done needs a date, as drawn. The reload test opens the link the page now carries, as a real reload does.
- `schedule.matrix`: picked dates must NOT send the organiser to the team.

## Open
1. **One red test, in the other worker's file.** `organiser/__tests__/consistency.matrix.test.tsx` ("no short weekday or month names") fails on `p3/v2/WhenIsItSheet.tsx` (its `WD` list). This branch may not edit `p3/v2/`.
2. Merge the final `claude/when-is-it-draw` in, then open one PR for both.

## Production shapes (counts only, 2026-12-27)
Live repeating events: 13 have past nights and nothing coming (12 with no rule, 1 stored date list), so their public pages change to "No date announced yet". 29 have a rule and dates coming, 4 of those with a cancelled night coming. 1 has no rule and a date coming. 1 paused weekly and all ended events look as before.

## PR body lines
## Verified on real data
- Shapes surveyed: format x lifecycle x rule x coming / cancelled / past, read-only counts on production, 2026-12-27 (above).
- Checks run: unit tests, typecheck, build, knip, mojibake, dancer-area isolation, eslint on changed files against main.
- NOT verified: a save against the real server; the live share card image; production flag values.
## Phone QA
- Sizes checked: 390x844 and 320x640, nothing spills sideways.
- Walked: all 22 create, public, Home and My events states of the drawing, on the real components with made-up data.
- Not verified: a real phone; a Vercel preview.

## Checks
- tsc run on 7d1b6ed (`-p tsconfig.app.json`): 0 errors. Build passes. Knip, mojibake, isolation pass. ESLint: no new errors against main in this part's files.
- Full unit suite, run on 021994f: 45311 passed, 20 failed in 8 files. 5 files under `tests/` (17 tests) fail the same way on `main`. Of the other 3, two were fixed and re-run green on 7d1b6ed; the third is Open 1. The full suite was not run again after that.
- The walk ran before the last two merges, in two passes: `when-save-error` and `pub-past` passed in the first, `when-saved-closes` and `pub-none` in the second (they need different made-up server answers).
- `check:bundle-budget` FAILS here: it cannot read the `resolve.alias` block in `vite.config.ts`. This branch does not change that file or the script, so bundle size is unchecked.
- Git skipped the repository hooks here (`.githooks/*` is not executable in this sandbox). Not run: Playwright e2e, the numbered database checks.

## Flags
Create needs ORGANISER_MATCH_CREATE. The prompts need ORGANISER_HOME_V2 + ORGANISER_MATCH_HOME, and ORGANISER_LOOK_EVENTS + ORGANISER_MATCH_MY_EVENTS. The public page needs none. No new switch.
