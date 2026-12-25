# Handover: flyer reader fixes

Branch `claude/flyer-reader-fixes`. Brief: `docs/briefs/flyer-reader-fixes.md` on `brief/flyer-reader-fixes`.

**Done:** all five faults, with tests from the ten real replies. PR #3654 is open; another session opened it and pushed two commits here (9e18a64, 5bbfd80), which are kept. **Left:** check its description against the text below; this session could not read or edit it (`gh pr` is refused here and the ticket forbids `gh api`).

- tsc run on 2bfc467b05fe01d8a91e5fa71e05de7d627e9bc9: 0 errors in branch files (both `tsconfig.json` and `tsconfig.app.json`; the first push had a type error only the second one shows, fixed in 5bbfd80)
- Files: 3 source, 4 test (the brief said 6 in all; the replies are a separate `.json` because `check:no-social-word` reads code files and one real label is "Social").
- One code review round: 2 findings, both fixed (a monthly night read as weekly; a second day dropped on a late night). 9e18a64 then reversed the second on purpose: a late night ending the next morning is one night, so a real two-night flyer sent in that shape loses its second night with no note.
- `npm run lint`: 7 links red, all also red on `main`: check:no-social-word, lint:architecture, check:rpc-typing, check:years-dancing-formatter (and its self-test), check:wallclock-brand, check:journey-grid.
- `check:images` (strict) and `check:p3-refusal-reasons` are red the same way on `main`.
- The git hooks did not run (not marked executable in the clone); the checks were run by hand.

## PR text

## Summary
The flyer reader could not work against the live function: the photo went under the wrong key, and real answers were refused or gave a draft that Save draft refused. This fixes the five faults in `docs/briefs/flyer-reader-fixes.md`. **The switch `organiserFlyerReader` stays OFF.**

1. The post sends `image_base64` (pinned in a test).
2. Weekday words ("Wednesday", "Thu", "Saturdays") become 0-6. An unknown word becomes null, never a refused reply.
3. A session with no end stays in the tick list with its start, unticked. The same goes for any time or name the form would refuse.
4. Only dates from today on are used. A weekly flyer whose dates have passed starts on the next such weekday, marked to check. A list keeps every future date, as "Other dates". All past with no weekday: the date is empty and a note says it has passed.
5. "Several events" with no real date and one shared weekday is weekly, with no events note. "First Saturday of the month" is not treated as weekly.

Also fixed, because each could block Save draft: an `http://` ticket link (now https), 31 dates where 30 is the limit, an impossible date, and a price the form refuses.

**Decisions to check**
- A several-events flyer that prints several dates keeps every future one, marked "Check this", and keeps the events note. The real "fridays" reply lists three dates of one event.
- A late night whose end date is the next day is one night. A flyer for two late nights sent in that same shape would lose the second.
- A monthly flyer whose date has passed and that names no week of the month gets no date.
- On the one-page New event screen there is no tick list, so an unticked session is not shown there. That was already so; no screen changed here.

**Existing tests changed, and why:** the past-date rows and three past-date tests asserted that a draft starts on a past date, which is fault 4. The long-range test allowed 31 dates, which Save draft refuses. The request test asserted the wrong key.

**Tests that catch it:** the ten real replies in `flyerToDraft.matrix.test.ts` and `flyerStart.render.test.tsx`. On the unfixed code 71 of 189 tests in the flyer test files failed.

## Six situations
- Signed out: n/a, per the brief.
- No signal: existing offline test green.
- Reload or Back: n/a; the tests from #3644 stay green.
- Second save: three real replies, first save refused, second lands, one create sent.
- Account type: n/a, per the brief.
- Off or not loaded: existing flag-off tests green.

## Verified on real data
- Shapes surveyed: ten real replies of the live function, 2026-12-25 (festival, several events, weekly, one-off, not enough), each run at five different "today" dates. No database read: this change reads no tables.
- Checks run: organiser/p3/new tests 926 of 926; tsc 0 errors; build, knip, dancer-area isolation, mojibake, integrity, legacy tables and RPCs, write doors, image widths all pass; full unit run 43357 passed, 17 failed in 5 files (run on 72f9d42, before the last small commits), the same 17 on main in this sandbox (12 need the live database, 5 in integrityCouldNotRun).
- NOT verified: a read against the live function from this branch; the switch turned on in production; the picture upload (not faked in the browser walk, so the walk ends at "Your draft is saved, but not all of it").

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: with the switch on locally and the function faked with each of the ten real replies: pick a flyer, open the form, Save draft on at both sizes, no sideways scroll; at 390x844 Save draft was tapped and the create was sent.
- Not verified: a real phone; the one-page New event screen in a browser (unit tests only).

Preview: not found from the build sandbox (Vercel is not reachable there).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAzrdAo4jYDBQrUVCY
