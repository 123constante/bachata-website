# New event Tickets, Flyer and Video sheets: review fixes

Size: 3 files, 200 lines
Repo 123constante/bachata-website. Branch `claude/new-night-d` ALREADY EXISTS with PR #3066: check it out from origin and add commits. Do not open a new PR. Flag `organiserMatchCreate` stays off.
Full review: `origin/claude/review-3066-r1:docs/review/3066-r1.md`.

## Files (only these, under src/modules/organiser/p3/new/)
sheetsD.tsx, sheetsD.css, __tests__/newNightSheetsD.test.tsx.

## Fix
1. Video upload must use the `venue-videos` bucket (`uploadToR2(f, 'venue-videos')`; the `events` bucket refuses video). Check that `uploadToR2` accepts that bucket name; a failure message for a video must not tell the person to choose a photo. Test the bucket argument.
2. Commit to the draft at the moment the sheet says it is saved (Save my price, Save my link, Door, Free, and each "Take it off"), so Close never throws away something shown as "Saved". Typed input that was refused stays in the field.
3. Money: "Set my price" must not store anything and must not claim "Selling here" (selling on this site is not wired; a stored price would read as a door price). Keep the hero exactly as the mockup draws it. Tapping "Set my price" shows one short line under it: "Selling tickets here is not ready yet." Remove the sell view's save path and its "Price set / Selling here" state.
4. The held flyer must not carry over to another event: key it to the draft it was picked for (series id), and drop it for any other. Keep the mockup words. Wiring the upload into the page is a later brief: say so in the PR body as a blocker for switching the flag on.
5. Close is disabled while a video is uploading.

## Tests
Door then Close: the draft keeps door. Link saved then Close: the draft keeps the link. "Set my price" changes nothing in the draft. A flyer held for one series id is not offered for another. Close disabled while busy. Run the new tests against the old code first.

## Done
tsc: 0 errors in touched files. Update the PR body so both check scripts exit 0. Handover `docs/briefs/HANDOVER-new-night-d-fix1.md`.
