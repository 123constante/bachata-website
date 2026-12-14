# ev-venue-desc fix B: video and find-the-venue sheets

Size: 4 files, 200 lines
Design: owner-approved frozen mockup `night-timeline.html`; every frame's text and CSS is in `docs/briefs/evvd-fix-b-frames.md`.

Read this brief and its frames file with `git fetch origin brief/evvd-fix-b && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser`.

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
Files: `p3/v2/VideoSheet.tsx`, `p3/v2/videoSheet.css`, `p3/v2/VenueFind.tsx`, `p3/v2/venueFind.css`.
1. Video sheet: title same size as the other sheet titles (today too big); buttons, "+ Add", "Done", "Remove" are bold; helper text is the frame size (today smaller).
2. Video link input placeholder reads "Or paste a YouTube link" (today "https://"). Put the words in VideoSheet.tsx; do not edit the copy files (another worker owns them).
3. VenueFind: the helper line "This changes Friday 11 December only." reads "This changes Fri 11 Dec only." using `dateWords.replace(/([A-Za-z]{3})[A-Za-z]*/g, '$1')`.
4. VenueFind (find-by, venue name, maps link): the "Back" link is left-aligned (today centred).
5. VenueFind: the venue name and Google Maps link inputs have big centred placeholders "Venue name" and "Google Maps link" (today none), styled as the frames.
6. VenueFind "Which one is it?": remove the extra "Back" under "None of these" (match look only; the sheet keeps its header Close).

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
