# ev-venue-desc fix C: add-a-venue form and its panels

Size: 2 files, 200 lines
Design: owner-approved frozen mockup `night-timeline.html`; every frame's text and CSS is in `docs/briefs/evvd-fix-c-frames.md`.

Read this brief and its frames file with `git fetch origin brief/evvd-fix-c && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser`.

Owner rule: fix only what a person would notice. No new test pages, no pixel chasing.

Rules:
- Change only the match look (flag `organiserMatchEventPage` on). Flag off keeps today's DOM and words.
- CSS sizes in px from the frames file (phones use a 13.5px root), font stack starts with "Inter Variable". HTML entities in JSX.
- Sheet scrim in the sheets you touch is warm `rgba(20, 8, 0, 0.45)`, not neutral grey. Scope it so other sheets keep theirs.
- Buttons that cannot work stay disabled and grey. Toasts and messages keep long date words.
- Edit only the files listed, plus their existing tests. Do NOT edit `p3/v2/WhereSheet.tsx` or `p3/new/sheets.tsx`. If an item needs another file, do not edit it: name the item in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per item below: component, the frame that shows it, GAPs. End with a coverage count and paste it in the PR body.

## Fix
Files: `shared/VenueAddSheet.tsx`, `shared/venueAddMatch.css`.
1. Add-a-venue form and the "Website and phone" panel: label-to-input gaps are the frame size (today too big); input text is the frame size and weight (today too large and bold).
2. Tiles show the word ABOVE the "+" (today the "+" is above the word).
3. Station and parking are two separate lines (today they run into one paragraph).
4. The name input shows a focus ring as the sheet opens; the frames show none. Remove the on-open ring but keep a visible ring for keyboard focus.
5. "For dancers" panel: section gaps follow the frames (today tighter).

Only `look="match"` changes; the default look stays.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
