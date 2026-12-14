# Brief: ev-d B, the class sheet for one date
Brief-version: 2
Branch: claude/ev-d-b
Lane: normal, Sonnet.

Size: 4 files, 120 lines
Design: frozen spec `docs/briefs/ev-d-spec/ev-d-scope-sheet.json` in this branch (element positions and CSS at 390x844). Grep it, do not read it whole.

## Goal
The class sheet opened from one date matches its frozen drawing. Flag `organiserMatchEventPage`; flag-off output unchanged.

## What main lacks
- Pending invite rows render after "+ Add a teacher" -- grep: `<ClassInvites` in v2/SessionSheetV2.tsx sits after `{group}`.
- The sheet title is the class name, the drawing shows the type ("Class") -- grep `title=` in v2/SessionSheetV2.tsx.
- "Not running on ..." and "Remove this one" both show; the drawing shows only one -- grep `ses-quiet`.

## Files
- src/modules/organiser/p3/v2/SessionSheetV2.tsx
- src/modules/organiser/p3/v2/PeopleGroup.tsx
- src/modules/organiser/p3/v2/__tests__/sessionSheetNight.test.tsx (new)
- src/modules/organiser/p3/v2/ClassInvites.tsx (only if the row container's spacing needs it)

## What to build
1. Flag on: the pending invite rows sit inside the teachers group, between the person rows and "+ Add a teacher". For example a `beforeAdd?: ReactNode` prop on PeopleGroup, with SessionSheetV2 passing ClassInvites there. The invite sheets ClassInvites opens must keep working, including the picker's invite row (`prefill`).
2. Flag on, night sheet (`ctx="night"`), existing row: title is `typeLabel(d.type)`.
3. Flag on: when `notRunning` is given, do not render the quiet "Remove this one" button.
4. Test each of the three, and that flag-off order and buttons are unchanged.

Expected y values: sheet 149.7, header 165.7, Name 215.7, Level 374.1, Teachers 490.3, the line "This changes Fri 11 Dec only." 690.5, main button 718, ghost button 780. The short date in that line comes from another brief (NightBody.tsx); do not change it here.

## Do NOT touch
- NightBody.tsx, EditorV2.tsx, any fixture file.

## Done when
CI is green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
Read this brief with `git fetch origin brief/ev-d-b && git show FETCH_HEAD:docs/briefs/ev-d-b.md`. Never run `gh api`.

## INVENTORY.md step
In the last commit message body, list the three changes, each "covered" or "not covered: why", ending with a coverage count "N of 3 covered".

## Verified on real data
- Shapes surveyed: invites are name-only rows (organiser_class_invite_list_v1); they never add a session person. No new read or write.
