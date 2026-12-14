# ev-venue-desc fix A: description and flyer sheets

Size: 5 files, 200 lines
Design: owner-approved frozen mockup `night-timeline.html`; every frame's text and CSS is in `docs/briefs/evvd-fix-a-frames.md`.

Read this brief and its frames file with `git fetch origin brief/evvd-fix-a && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser`.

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
Files: `p3/v2/AboutSheet.tsx`, `p3/v2/copyFlyer.ts`, `p3/v2/copyVideo.ts`, `p3/v2/aboutMatch.css`, `p3/v2/flyerSheet.css`.
1. The helper line "This changes Friday 11 December only." reads "This changes Fri 11 Dec only." (description, flyer and video sheets). Short form of the passed words: `d.replace(/([A-Za-z]{3})[A-Za-z]*/g, '$1')`. Only this helper line; labels, toasts and messages keep long words.
2. Description sheet header: the title is centred on the sheet (today it sits left of centre) and the header has a bottom border line.
3. Flyer and photo sheets (video sheet has another worker): title same size as the other sheet titles (today too big); buttons, "+ Add", "Done", the "Main" chip, "Remove" and "Back to all pictures" are bold; helper text is the frame size (today smaller).

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
