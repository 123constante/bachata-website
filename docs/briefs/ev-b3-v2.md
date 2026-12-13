# ev-b3 V2: own video sheet with upload and link

Size: 5 files, 350 lines
Design: owner-approved frozen mockup `night-timeline.html`; every frame's text and CSS is in `docs/briefs/ev-b3-v2-frames.md`.

Read this brief and its frames file with `git fetch origin brief/ev-b3-v2 && git show FETCH_HEAD:docs/briefs/<file>`. Never run `gh api`. All paths are under `src/modules/organiser/p3`.

Rules:
- The new look shows only when `flags.organiserMatchEventPage` (from `@/lib/featureFlags`) is on. Flag off keeps today's DOM and words exactly.
- Keep new words in your own copy file or component, not `v2/copy.ts`. HTML entities in JSX, never raw Unicode punctuation.
- CSS sizes in px from the spec (phones use a 13.5px root), font stack starts with "Inter Variable".
- Typed input is never lost on an error. A failed upload or save shows its error. A control that cannot work is disabled with a reason. Closing an untouched sheet sends no command. Closing during an upload must not save a half result.
- `FlyerSheet` is also used by the create flow (`new/newNightSheets.tsx`): the create flow must not change.
- Edit only the files listed. If a frame needs another file, do not edit it: name the frame and reason in the PR body.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): one row per frame in the frames file: which component draws it, what data reaches it, which taps open it, and GAPs where today's code cannot draw it. End with a coverage count and paste it in the PR body.

## Build
Files: new `v2/VideoSheet.tsx`, new `v2/videoSheet.css`, `v2/NightVideo.tsx`, `v2/FlyerSheet.tsx`, new `v2/__tests__/videoSheet.test.tsx`.
With the flag on, the Video chip opens `VideoSheet`: upload from phone, link field with Add, the Instagram or TikTok line, the bad-link line, the has-video state with "Upload a different one" and "Remove video".
Upload: reuse the logic in `new/sheetsD.tsx` (`venue-videos`, `MAX_VIDEO_BYTES`, `uploadToR2`). Too large or wrong type shows a line.
Find where today's video is stored (the link field in `FlyerSheet`) and save to the same place, with the same "every week" or "this date" scope as today. If an existing video exists, never drop the flyer or photos.
With the flag on and in the event page's use only, remove the video link field from `FlyerSheet`.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, and put `[worker-done <ticket>]` in the last commit subject.
