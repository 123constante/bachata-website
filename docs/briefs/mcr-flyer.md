Size: 4 files, 260 lines
Design: organiser-mockups/new-night.html (frozen, owner-approved "build this"); values are pasted below because the worker cannot open it.

# Flyer reading and the page it fills: four differences (screen flyer-reader)

Repo 123constante/bachata-website, base main at 29b57cd38 or later. All paths under `src/modules/organiser/p3/new/`.
Gate every change on `flags.organiserMatchCreate && flags.organiserFlyerReader`. Flags off = today's DOM and behaviour exactly. Do not turn any flag on. No new server command.
Px only, never rem. Font `"Inter Variable"`. HTML entities in JSX. Edit with scripts/safe-edit.py / safe-write.py.
Never run `gh api`. Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:docs/briefs/mcr-flyer.md`.

## Inventory first
Write INVENTORY.md in the PR body: every element of the two pictures below, each marked done / already matching / not done, with a coverage count (X of Y).

## Files
`FlyerStart.tsx`, `NewNightPage.tsx`, `newNight.css`, `__tests__/newNightFlyer.test.tsx` (new).

## 1. Reading state (FlyerStart.tsx, the `st.s === 'reading' || (goodRead && !held)` branch)
Flags on: a full-screen white overlay (position fixed, inset 0, z-index 60, covers header and bottom nav), padding 10px 16px 20px, containing only:
- title `Reading your flyer &hellip;` (with the space): 23px, weight 700, line-height 31.05px, colour rgb(29,10,3), centred, margin 24px 0 16px; role="status".
- thumbnail of the picked photo: width 112px, height 150px, border-radius 10px, object-fit cover, margin 16px auto 0, display block. Keep the picked File in FlyerStart state in `pick()` and use an object URL (revoke on change/unmount). Without createObjectURL, show the gradient `linear-gradient(150deg,#4a1606,#b9481a 60%,#f0a35e)`.
No sentence, no buttons, no Cancel (the mockup has none). Keep testid `p3-flyer-reading`. Every non-reading state (not enough, problem, offline, refused, failed, choose) is unchanged.

## 2. The flyer must survive to the new page
- `FlyerStart.open()`: when flags on, also `setHeldCover(file, draft.seriesId)` (from `./sheetsD`), so NewNightPage has the flyer as its cover.
- `NewNightPage`: read `flyerHandoffFor(boot.draft.seriesId)` once (as CreateStepsV2.tsx does), and in `onCreated` call `recordFlyerSave(handoff, latestDraft)` then `forgetFlyerHandoff()`. Use a ref for the latest draft.
- Show what the reader could not do, only when present: each `handoff.notes[].text`, plus `Flyer says: <venueSaid>` when venueSaid is set and no venue is picked yet. Small muted text (12px, rgb(107,95,87), centred) under the header block. A clean read shows nothing. No "Read from your flyer" line.

## 3. Done chips
A done chip reads `&#10003; <Label>` and gets class `nn-done`: background rgb(231,244,234), border-color the same, colour rgb(23,113,58). Take the exact greens from the mockup names --okbg / --ok if newNight.css already defines them. Done when: Venue = `live.venue`; Tickets = `live.pay.length > 0 || live.ticketUrl.trim()`; Flyer = `hasCover`; Video = `(live.videoUrls?.length ?? 0) > 0`; Description = `live.description.trim()`.

## 4. Main picture under the rows
After the Organisers row, when a cover File is held: a button, aria-label `Your main picture`, width 112px, height 150px, border-radius 10px, margin 16px auto 0, display block, the photo as cover (object URL, revoked properly), opens the flyer sheet (`open('flyer')`), disabled while busy. No file held (for example after a reload) = no button.

## Tests (new file)
Flags off: reading state and NewNightPage chips unchanged. Flags on: reading state has title + thumb and no button; after a good read the cover is held for that seriesId; chips show done for filled facts only; thumb appears only with a held file and opens the flyer sheet; notes appear only when present; onCreated records once and forgets. If an existing flyerStart test asserts Cancel with flags on, set that test's flags so it covers the flags-off path.

## Done
tsc and the unit tests pass in CI; PR body has "Verified on real data" and "Phone QA" filled honestly. Stop and report rather than exceed 4 files.
