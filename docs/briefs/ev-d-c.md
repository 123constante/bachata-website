# Brief: ev-d C, the notes after a save on a date
Brief-version: 2
Branch: claude/ev-d-c
Lane: normal, Sonnet.

Size: 5 files, 150 lines
Design: frozen specs `docs/briefs/ev-d-spec/ev-d-undone.json` and `ev-d-date-saved.json` in this branch (element positions and CSS at 390x844). Grep them, do not read them whole.

## Goal
After "Undo my changes" and after saving a one-off event's date, the green note in the drawing shows. Flag `organiserMatchEventPage`; flag-off output unchanged.

## What main lacks
- The undone note can vanish: `undoneId` is `useState` inside NightBody (grep `undoneId`), and a walk after a real undo showed no note. -- grep: dateNotes
- No "Saved." note after a one-off date save -- grep: `nc-saved` in src/modules/organiser/p3/v2 prints nothing.
- NightBody passes the long date to the class sheet (`dayLabel={long}`); the drawing says "This changes Fri 11 Dec only." -- grep: dayLabel={shortDay

## Files
- src/modules/organiser/p3/v2/NightBody.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/NightChanged.tsx
- src/modules/organiser/p3/v2/OneOffBody.tsx (only if the date save is wired there)
- src/modules/organiser/p3/v2/__tests__/dateNotes.test.tsx (new)

## What to build
1. Undone note: first write a test that does undo, then the refetch and re-render EditorV2 does, and expects the note "Fri 11 Dec is the same as every Friday again." Then keep the state where it survives (EditorV2, or keyed by date). Report in the commit body whether the test failed before the fix.
2. After a one-off event's date is saved and the event is live, show a note "Saved." under the date header, same `nc-note` style as the other notes in NightChanged.tsx. No note when the save fails or nothing changed. It goes away when another date or event is opened. The words are in `model/saveWords.ts` (`detailsSavedOne`, plain form "Saved."); non-live states keep their own existing wording and get no new note.
3. NightBody: flag on, `SessionSheetV2` gets the short label (`shortDay(date.occurrence_date)`) as `dayLabel`. Leave `invite.dateLabel` long.

## Do NOT touch
- SessionSheetV2.tsx, PeopleGroup.tsx, any css file, WhenSheet.tsx, any fixture file.
- The timeline and card markup of the date page: other frames already match.

## Done when
CI is green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
Read this brief with `git fetch origin brief/ev-d-c && git show FETCH_HEAD:docs/briefs/ev-d-c.md`. Never run `gh api`.

## INVENTORY.md step
In the last commit message body, list the three changes, each "covered" or "not covered: why", ending with a coverage count "N of 3 covered".

## Verified on real data
- Shapes surveyed: no new read or write; both notes are screen state after an existing save.
