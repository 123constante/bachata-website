# ev-sessions: match people picker and invite sheets (flag organiserMatchEventPage, stays OFF)

Size: 5 files, 120 lines
Design: frozen ev-sessions mockup, cases in docs/briefs/ev-sessions-fixtures-b-frames.md on branch brief/ev-sessions-fixtures-b; values below are measured from the shot diffs. Change only what is listed. Flag off must look exactly as today.

Files (all under src/modules/organiser/p3/v2/): people.css, PeoplePickerScreen.tsx, ClassInvites.tsx, plus the tests that assert changed words (__tests__/peopleMatch.test.tsx, classInvites.test.tsx).

## people.css
Cause: `.pm-sheet` rules lose to `.ev2-sheet .x` (v2.css) and `.ev2-look:is(.ev2,.ev2-sheet) .btn.pri/.sec` (look.css). That is why buttons are orange, fonts and sizes wrong. Scope every sheet rule as `.ev2-sheet.pm-sheet .ev2-sheet-panel ...` so it wins (specificity, no !important).

- Panel: flex column, gap 10px, padding 16px, radius 22px 22px 0 0, background #fff, font Inter Variable; buttons, inputs, textarea, links inherit that family.
- Head: margin 0, padding 0, min-height 40px, centred. Title 700 19px/25.65px #1d0a03. Close/Back 600 19px #b9481a.
- Body: display grid, gap 10px.
- .flab: 400 12px/16.2px #6b5f57.
- .fld: margin 3px 0 0, min-height 50px, padding 12px, 600 15px/20.25px, #1d0a03, border 1px solid #b9ada2, radius 12px, no dark focus border. `.flab + .fld { margin-top: -7px }` (3px visible gap). `.fld:not(textarea):has(+ .btn) { margin-bottom: 10px }`.
- textarea.fld: min-height 168px, 600 15px/20.25px.
- .btn (includes the WhatsApp anchor): margin 10px 0 0, radius 14px, 15px, min-height 48px.
- .btn.pri: #fff on #1d0a03, no orange, 700, min-height 52px. .btn.sec: #1d0a03, transparent, border 1px solid #e8e2dc, 600.
- .btn:disabled: opacity .4 (primary then reads grey).
- .err: margin 4px 0, 400 15px/20.25px #b3261e.
- While a pm-sheet is open, hide the session sheet behind it (its state kept): `body:has(.ev2-sheet.pm-sheet) .ev2-sheet.ses-sheet { visibility: hidden; }`
- Picker: `.pm-find input` margin 3px 0 0; focus outline 3px solid #1d5fd0, outline-offset 2px (border stays #b9ada2); placeholder #757575.
- `.pm-row` border-bottom 1px solid #e8e2dc (rows and invite row).

## PeoplePickerScreen.tsx (match look only)
- "All teachers" heading only when the "On your team" group is not empty.
- Invite row text: `+ Invite “{name}” on WhatsApp`.

## ClassInvites.tsx
- FAIL_COPY uses a curly apostrophe (`Couldn’t make the link. Try again.`).

## Done
CI green. PR body from the template. Do not touch today's look or other callers.

## Accepted differences (do not fix)
Teacher list order (app sorts by name); new unsaved pick has no "Profile not claimed yet" (needs a saved session); full weekday in message; preview link host; picker-dj; invite-oneoff; edit-rooms; not-running-sheet; empty.

## Inventory first
Write INVENTORY.md in the PR body (not a repo file): each item in this brief, with file:line in current main, marked present or GAP before you change anything. End with a coverage count (N of M already present). If an item is already on main, skip it and say so.
