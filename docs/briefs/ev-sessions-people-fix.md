# ev-sessions: fix people picker and invite sheets after shot diff (flag organiserMatchEventPage, stays OFF)

Branch: claude/ev-sessions-people
Size: 3 files, 40 lines
Brief-version: 2
Design: frozen ev-sessions mockup, cases in docs/briefs/ev-sessions-fixtures-b-frames.md on branch brief/ev-sessions-fixtures-b. Causes below were measured 2026-12-14 from shot diffs of PR #3205. Do not re-measure; change only what is listed. Flag off must look exactly as today.

Work ON TOP of the existing commit of claude/ev-sessions-people (PR #3205 is open). Never rewrite or force-push it.

## What main lacks
- extends: pm-sheet buttons, inputs, textarea, links and .flab render in unloaded 'Inter' at weight 400 -- grep: pm-sheet
- extends: pm-sheet scrim is grey 30 percent, mockup is brown 45 percent -- grep: ev2-sheet-scrim
- extends: class invite list error is unstyled outside .pm-rows -- grep: class-invite-error

## Files
- `src/modules/organiser/p3/v2/people.css`
- `src/modules/organiser/p3/v2/ClassInvites.tsx`
- `src/modules/organiser/p3/v2/__tests__/classInvites.test.tsx`

## Changes
1. people.css: the rule `.ev2-sheet.pm-sheet .ev2-sheet-panel button, input, textarea, a { font-family: inherit; }` resolves to 'Inter' from an element in between. Set `font-family: 'Inter Variable', system-ui, sans-serif` there, and on the pm-sheet `.flab` rule.
2. people.css: add `.ev2-sheet.pm-sheet .ev2-sheet-scrim { background: rgba(20,8,0,.45); }`.
3. people.css: `.ev2-sheet.pm-sheet .ev2-sheet-panel #ci-name { font-size: 12px; }` (name field only).
4. people.css: `.pm-head` column-gap 0 (title sits 4px right of the mockup).
5. ClassInvites.tsx, match look only: when Resend or Remove fails, draw the error inside the `.pm-irow` of THAT invite (use the mutation's variables.invite_id), as its last child, so it sits above the row divider. CSS: `.pm-rows .pm-irow .pm-err { flex-basis: 100%; margin: 4px 0 0; font-size: 15px; line-height: 20.25px; font-weight: 400; color: #b3261e; }`. If the row is gone, or the error belongs to no row, keep a fallback line under the list with the same look. Never drop an error. Flag off unchanged.
6. Test: flag on, failed Resend shows the error inside that invite's row, once.

## Prototype checklist
- [ ] (Resend | error inside the same row | prototype)
- [ ] (Remove | error inside the same row | prototype)
- [ ] (Back on invite sheet | session sheet | prototype)

Any OLD row = not done.

## Inventory first
Write INVENTORY.md in the PR body (not a repo file): each item above with file:line on this branch, marked present or GAP before you change anything, and a coverage count (N of M already present).

## Done
CI green. Do not touch other callers or today's look.
