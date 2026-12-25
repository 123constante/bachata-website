# Handover: P693-P695 editor v2 failed saves

- Branch: `claude/editor-save-failures`. The bot opens the PR on push; the body is below the `---` (this worker may not call the GitHub API, so it could not set it).
- Done: everything in the brief. Left: paste the PR body, owner phone test.
- tsc run on b23d629: 0 errors in branch files (0 in the whole repo).
- The git hooks in this sandbox are not executable, so git skipped them; the same gates were run by hand (table below).

---

## Summary
When a save in the organiser editor v2 fails, the organiser now sees it, keeps what they typed, and can try again.

- **P693, retry after "someone changed this first":** the save run kept the refused version and sent it again for ever. It now keeps a version only when a step landed, and otherwise uses the refetched one. Keys and the landed list are unchanged.
- **P694, silent failures:** sheets with no error line of their own now use the editor's existing red bar (`nb-fail`). The toast could not do it: it sits behind an open sheet. The bar goes after 8 s, on a tap, or at the next save.
- **P695, flyer, gallery, video on the "Every" tab:** the save throws on failure (`throwIfFailed`, now shared with NightBody), so the sheet stays open with its error and the link stays in the box.

**One difference from the brief.** After a lost answer (no signal), the retry sends the identical request, old version included. The brief says to keep the version only when a step landed, but the existing test `pauseRetryKey` requires the identical request, and it is the safer rule: the write may have landed. If someone else also saved meanwhile, the organiser gets one "changed" message, and the next try works.

### Every save caller and what the organiser sees on failure
| Caller | Sheet | Before | Now |
|---|---|---|---|
| EveryBody `send` | name | line in sheet | same |
| EveryBody `send` | venue (new look) | line in sheet | same |
| EveryBody `send` | venue, listed pick (old look) | nothing | red bar |
| EveryBody `send` | music, description | nothing | red bar |
| EveryBody `saveOrgs`, `saveRepeat` | organisers, repeats | nothing | red bar |
| EveryBody `saveFlyer`, `saveBoth`, `saveGallery` | flyer, gallery, video | nothing; link cleared | line in sheet, link kept |
| EveryBody `saveProg` | class sheet | line | same |
| EveryBody `setLife('live')` | no sheet open | nothing | line on the page |
| EveryBody `setLife('paused')`, `endDo`, `cancelEventDo`, `resumeEnded`, `resumeNow`, `liveAgain`, `bringBack` | status sheets | line | same |
| NightBody `save`, `saveToEvent` | class sheet | red bar | same |
| NightBody `saveVenue` | venue | line; nothing if the date could not be read | line in both |
| NightBody `saveAbout` | description | nothing | red bar |
| NightBody `saveFlyer`, `saveBoth`, `saveGallery`, `saveUsualGallery` | flyer, video | line | same |
| NightBody and NightCard "Back to usual" (where, description, flyer) | sheet closes at once | nothing | red bar |
| "Back to usual" (price) | price | line | same |
| NightCard `saveVenue`, `saveAbout` (old look) | venue, description | nothing | red bar |
| NightCard flyer and gallery, WhenSheet, PriceSheet | own sheets | line | same |
| OneOffBody `send` | name | nothing | line in sheet |
| OneOffBody `send`, `saveOrgs` | music, organisers | nothing | red bar |
| OneOffBody `setLife('live')` (old look) | no sheet open | nothing | line on the page |
| OneOffBody `setLife('paused')`, `endDo` | pause, end | line | same |
| EditorV2 link, add date, first date, how to pay, cancel, bring back, remove date | own sheets | line | same |
| EventStatus, PausedCard, NightUndo, TicketsV2 | own sheets | line | same |
| Any Undo | toast | "Couldn't undo" | same |

### Known limits (outside this brief's files)
- **Music and Organisers after a conflict:** these sheets keep the list from when they opened, so a second "Done" writes that list over the other person's change. A proper fix belongs in `MusicSheet` / `OrgSheet`.
- **Old-look flyer sheet:** a red line from a failed video add or photo remove stays after a retry that worked (`FlyerSheet.tsx`, `FlyerSheetToday`).
- **Description:** the red bar covers the top of the text box until it is tapped or 8 s pass. Close and Publish stay free. An error line inside `AboutSheet` would be nicer.

### CI steps run by hand
| Job | Result |
|---|---|
| typecheck (`tsc --noEmit`) | 0 errors |
| unit-tests | 43,224 passed, 5 failed, 4 contract files could not load. The 5 (`integrityCouldNotRun`) fail the same on `main`; the 4 files need a real Supabase key, which this sandbox lacks |
| knip, dancer-area isolation, mojibake (guard + self-test) | pass |
| integrity job: legacy tables, legacy program RPCs, write doors, image widths, plan hygiene, artifact policy, P3 specs, going legacy RPCs | pass |
| integrity job: `bin/check-integrity.sh`, entry-point proof | pass |
| integrity job: `lint:architecture` (50 violations), `check:images` strict (29) | red, the same counts on untouched `main`; none in this diff's lines |
| integrity job: `check:p3-refusal-reasons` | cannot run in this sandbox, the same on untouched `main` |
| e2e-smoke | first step 135 passed, 5 failed (ambassador queue, dancer photo); P3 step 144 passed, 14 failed (onboarding, page and person walks). Re-run on untouched `main` in the same sandbox: the photo test and all 14 P3 tests fail there too, and the ambassador file fails the same way on a repeat run. None of them opens the editor |
| perf-budget (production build) | not run |
| eslint on touched files | 9 errors, 9 warnings, the same counts as `main` |

## Verified on real data
- Shapes surveyed: read-only counts on production `event_series_p5`: live 44 recurring (13 with no repeat rule, 10 with several organisers), 14 one-off, 12 festival, 10 course; ended 21 recurring, 11 one-off; drafts 6; paused 2; versions 1 to 115. In 60 days, 5 event saves were refused for a version conflict and 127 for permission. Read `apply_aggregate_write_p5`: a repeated key returns the stored answer before the version check, so a write that landed is not made twice.
- Checks run: 19 new editor tests (real editor and save code, only the network faked) and 6 new version tests; 17 of the first 22 failed on the unfixed code. One `/code-review` round: 3 findings fixed, 1 withdrawn, 2 listed under Known limits. CI table above.
- NOT verified: a real failed save against production (no writes allowed); a real phone on a bad connection; the production build and its size budget; the CI results on GitHub (this worker does not call the GitHub API).

## Phone QA
- Sizes checked: 390x844 and 320x640 (Chromium, new look on, organiser test data, connection cut on save). Nothing spills sideways.
- Walked: music, description, video link and name on the "Every" tab: save with no connection, message seen, input kept, connection back, second try saved.
- Not verified: iPhone Safari with the keyboard open; night, one-off, flyer and organisers failures in a browser (covered by tests only, organisers and repeats by code reading); the Vercel preview (URL not known to this worker).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDDEpZ9xT7mBghTHmC
