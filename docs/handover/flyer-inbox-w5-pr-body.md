**PARTIAL: do not merge as W5.** Only item 5 of the brief (which event a flyer is for) is built. The new event card, organiser pick, "not sure" and "could not read" cards are not started. What is left, and three questions for the owner: `docs/handover/session-handover-2026-12-31-flyer-inbox-w5.md`.

## Summary
- Two names whose day, month or time words disagree ("Bachata Fridays" / "Bachata Saturdays") are never a sure match, even when the date, venue and organiser agree.
- Two names that share only a kind-of-night word ("Moonlight Social" / "Sunday Social") are no longer alike. Such a flyer reads as "New event" instead of "Which event is it?".
- The same venue on the same day still asks, because that is a real candidate.

"New event" rows still do not open: that is item 4, not built. Until it is, a flyer that moves from "Which event is it?" to "New event" can no longer be opened from the inbox. **This is a step back if merged alone.**

## Verified on real data
- Shapes surveyed: the 55 names of live and paused events, compared old rule against new rule (3192 comparisons, 3162 the same, 30 changed). An event's own name, its name with a day and time, and its name with "Winter Edition" gave the same answer as before for all 55. 20 changes are wrong "sure" matches between five "... Salsa & Bachata" events, which now ask. 10 are flyers that asked and now read as new. The inbox holds 1 real card.
- Checks run: see the table below.
- NOT verified: the real card's own match was not run. Create plus go live in one batch was read in the live functions, not run (read-only access).

| CI job / check | Result |
| --- | --- |
| New tests on the old code | 6 of 18 fail, as they should |
| flyer-inbox tests | all pass (one shareUpload test failed once in the first full run, before any change, and passed since) |
| `npm run test:unit` | 49407 pass, 17 fail in 5 files this change does not touch: 12 need a Supabase key this sandbox lacks ("Invalid API key"), 5 in `integrityCouldNotRun.test.ts` need typescript in a temp folder. Not re-run on main |
| `tsc -p tsconfig.app.json` | 0 errors in branch files (27 elsewhere; the one naming this area is a missing generated route type) |
| eslint on the 2 files | pass |
| `check-knip.mjs`, `check:dancer-area-isolation`, `check:mojibake` | pass |
| Browser walk, e2e, full lint chain, integrity job | not run |
| Git hooks | did not run: `.githooks` files are not executable in this clone |

Build rules: 1 to 3, 6, 7: n/a (no save, screen, typed input or guard changed). 4: `match.test.ts`, "over 100 other socials", "no name read". 5: `matchFlyer` callers (`toRow`, `stageOf`, `canOpen`, `newerFor`) are unchanged and take the same three answers.

| Button | Destination | Prototype / OLD |
| --- | --- | --- |
| none added | | the four prototype screens are still to build |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiCB17Jd9VpCvqn8k62
