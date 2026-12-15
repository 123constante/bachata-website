# Handover: new-night-d fix1

Done (all 5 fixes, files sheetsD.tsx and its test only; sheetsD.css unchanged):
1. Video uploads use `uploadToR2(f, 'venue-videos')` (bucket is a free string in uploadToR2; the server decides). A photo-worded failure is replaced by "The video did not upload. Try again, or paste a link."
2. Tickets writes the draft at each save (link, Door, Free, Take it off). Refused input stays in the field.
3. "Set my price" stores nothing and shows "Selling tickets here is not ready yet." Sell view and "Price set / Selling here" removed.
4. Held flyer is keyed to the series id (`heldCover(seriesId)`, `setHeldCover(file, seriesId)`).
5. Close is disabled while a video uploads.

BLOCKER for switching `organiserMatchCreate` on: nothing in the page reads `heldCover(seriesId)` yet, so a picked flyer is never uploaded. Wiring it is a later brief.

Verified: 15 vitest tests pass; the 8 new/changed ones fail on the old code; tsc 0 errors in p3/new; check:mojibake clean.
Not verified: browser walk at 390x844, full `npm run pre-ship`, the review file `claude/review-3066-r1` (not on origin).
