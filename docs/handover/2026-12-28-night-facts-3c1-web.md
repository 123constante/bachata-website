# Handover: night facts 3c job 1, website (PR #3845)

- Done: everything in the brief. Code is in fa5585f; this commit only adds this file.
- tsc run on fa5585f: 0 errors in branch files.
- Left: **the PR body still has TO FILL lines.** `gh pr edit` is refused in the cloud session and the ticket forbids `gh api`. Paste the text below the line; both body checkers pass on it. Add the preview URL.
- Merge only after admin PR #3824 is applied.
- Found, not built: "Back to the usual venue" on a night has no Undo, because the page does not read the date's own city.

---

## Summary
Every organiser venue change now sends `acknowledge_people: true` beside the payload. It is added in one place, `envelope()` in `shared/seriesCommands.ts`, so Undo and "move them too" batches carry it. `series_scoped_change_p5` has its own envelope and adds it there.

**Merges after admin PR #3824 (migration 20270328100601) is applied.** It was not applied on prod at 11:30 UTC on 2026-12-28. From reading the prod functions, today's server ignores the extra key.

Every screen that changes a published event's venue already asked first (#3832), so no new sheet was needed. One wording fix: on "back to the usual venue" the sheet said "Undo before then and nothing is sent", but no Undo followed when the date also owned its city. All 34 live coming dates with their own venue are like that. The sheet now leaves that sentence out for them. Adding a real Undo there is not in this PR.

Coverage (`docs/design/night-facts-3c1/INVENTORY.md`):
- Asks + sends: Every tab and one-off, one night, back to usual, "Undo the changes to this date", date sheet, Details, Edit night, "Which dates?"
- Sends only: toast Undo; New event drafts (nobody holds a place)
- Not a writer: `venueCommand`, `copyPatches`, `writePlan` (nothing on screen uses them); `AddDateForm` / `addDate.ts` left as briefed

## Checks per job
| Job | Result |
|---|---|
| unit-tests | 46,428 pass, 17 fail in 5 files; the same 17 fail on main here (4 live-database suites with no key, and `integrityCouldNotRun`) |
| typecheck | tsc 0 errors (`tsconfig.json` and `tsconfig.app.json`); `check:rpc-typing` and `check:wallclock-brand` red, same output on main |
| architecture-guard | integrity, legacy tables and RPCs, write doors, image widths, mojibake, entry point, going RPCs, p3 specs: pass. `lint:architecture` and `check:images` red, same output on main. `check:p3-refusal-reasons` cannot run here, nor on main |
| knip, bom, dancer isolation, hook lint, preview prefixes | pass |
| perf-budget | build and chunk cycles pass. Bundle budget, first-load requests and lazy css red, same output on main. Lighthouse not run |
| phone-qa | full suite not run here; a walk was done instead (below) |

## Verified on real data
- Shapes surveyed: read-only counts on prod of dates by format, event status, date status, past or coming, own venue or not. 34 live coming dates have their own venue and all 34 also own the city; 5 older dates own a venue without a city; many archived events have no usual venue.
- Checks run: tests for each writer (sheet shown when people hold a place, Keep sends nothing, a failed count sends nothing and Try again counts again, the flag is beside the payload, Undo carries it), both own-venue shapes, a retry with the same key; the jobs in the table.
- NOT verified: a save against a server with #3824 applied; a real signed-out or admin account (a refused save was tested with a stand-in reply).

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: the event page with a stand-in server, one night and Every tab: pick a venue, sheet with 4 people, Keep (nothing sent), change, Undo. No sideways scroll on the sheet.
- Not verified: a real phone; Details, Edit night and the date sheet in a browser (covered by tests); the Vercel preview.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiC1EEBCaCffUT2tb9k
