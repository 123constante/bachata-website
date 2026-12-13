# ev-b3 D2: a date with its own changes, and undo (new event page)

Size: 5 files, 350 lines
Design: owner-approved frozen mockup; every frame's text and CSS is in `docs/briefs/ev-b3-d2-frames.md`. Build ONLY `ev-d-changed`, `ev-d-changed-list`, `ev-d-undo-ask`, `ev-d-undone`. `ev-d-past-date` and `ev-d-past-events` are a later slice: do not build them.

Read both files with `git fetch origin brief/ev-b3-d2 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- New look only when `flags.organiserMatchEventPage` is on. Flag off keeps today's DOM and words.
- HTML entities in JSX, never raw Unicode punctuation or emoji. CSS in px from the frames, font stack starts with "Inter Variable". Weekday and date words come from the data, never hard-coded "Friday".
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Write `INVENTORY.md` (scratch file, do not commit): every state in the four frames, what data reaches it, which tap opens it, GAPs. End with a coverage count and paste it in the PR body.

## Build
Files: `v2/NightBody.tsx`, new `v2/NightChanged.tsx` (note, "This week" tag parts, undo link, ask sheet, undo call), new `v2/nightChanged.css`, `r4/R4EventsMatch.tsx`, new `v2/__tests__/nightChanged.test.tsx`.

A date is "changed" when the occurrence owns any fact (`ownedKeys` in `v2/NightCard.tsx`, all facts) OR its programme differs from the series (session override, added session, removed session).
- Night page: the frame's note, "This week" tag on each changed class block, the undo link, then Cancel. A date with no changes shows none of these. A cancelled or past date shows no undo link.
- My events (`R4EventsMatch`): "Changed" on the date tile from `has_own_changes` in the home read (`next_dates`). No new queries.
- Undo link opens the ask sheet. "Keep my changes" closes it, no save. "Undo my changes":
  1. Facts: `resetNormalPlan` (`data/dates.ts`) plus a back-to-usual for any other owned fact it does not cover (see `backToUsualStep`). Do not un-cancel anything.
  2. Programme: the existing date programme save (`useDateProgramme` + the same payload builder NightBody's `save` uses), with every series session at its series title, times, levels and people, `removed: false`, and every date-only session `removed: true`. Put back series people removed for this date and remove people added for it. No new command, no admin change.
  - Each write uses the version it read. If the first lands and the second fails: keep the sheet open, say in plain words what was undone and what was not, and "Undo my changes" again finishes it without repeating harmful writes. Nothing to undo in a part sends nothing for it.
  - Success: sheet closes, the `ev-d-undone` note shows, data refetched, link gone.
- Known server gap (do not work around, mention in PR): a level-only session override can stay stored with the series value, so that date still reads "Changed" in the list. An admin fix follows.

## Test
Table-driven: unchanged date, fact-only change, session changed, added, removed, people added/removed, cancelled date, past date, series with no rooms. Assert the exact commands sent, the half-failure path and retry, and flag off unchanged.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
