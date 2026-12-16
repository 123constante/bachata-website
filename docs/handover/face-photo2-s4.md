# Handover: face-photo2 s4 (dancer photo screen, /app/me/photo)

Ticket dt_70bedb48d854. Branch `claude/face-photo2-s4` from origin/main 49616c6. Brief blob 89a16d8 (matches).

## What changed (flags.facePhoto2 only; it wins over flags.facePhoto)
- `photoScreenDeps.ts`: `frame: frameFacePhoto` added, swappable by tests.
- `useFaceCheck.ts`: `useFaceCheck(on, v2)`. New `frame(make)` frames the CROPPED blob (`faces: 1`), never the
  file: ok/unchecked = go, zoom = `{ square }`, refused = its own refusal state (`frameRefusal`, help from the 2nd).
  Same gen counter, so Back, a new pick, Choose another photo or unmount drop a late answer. v2 never re-checks at save.
- `PhotoScreen.tsx`: Next frames the crop. ok = today's preview. refused = stay in the crop with the refused crop +
  `frameWords` reason, nothing uploads. zoom = new `zoom` phase with the shared `ZoomConfirm` (no second preview);
  "Use this photo" saves ONLY the square; a failed save stays on the zoom with the reason (retry re-sends the square);
  "Choose another photo" goes back to picking, the old photo stays. Save logic split into `persist()` (shared by
  preview and zoom). Pick: v2 rule, examples only with no saved photo, one "Upload photo" button (no `capture`, so a
  phone offers camera and library), page title "Add your photo". Crop: v2 rule on top, button "Choose another photo".
  Dark look only: spec card (#121212, #333 border, r22, 20/16 pad, gap 14, #f5f5f5 15/21) and spec buttons
  (white 700 / outline #777 400, 48px, r8). Poster look keeps posterPhoto.css.
- New `__tests__/photoFace2.test.tsx` (16 tests). 14 fail on the unfixed code (the 2 that pass are flag-off and
  "late refusal shows no box"). AvatarUpload, ZoomConfirm, FacePhotoParts, faceFrame untouched.

## Spec differences left (outside the brief's files)
- Page title is the shell ScreenTitle (28px/800) above the card, spec has an 18px h3 inside it.
- Help link: FacePhotoParts renders 15px, whole line underlined; spec 6 is 13px with only "Message us" underlined.
- Crop instructions line and the Back link (with ?return=) are not in the specs; kept (crop needs them; focus mode needs Back).
- Poster look (VITE_ENABLE_GIG_POSTER): posterPhoto.css forces the rule to 14px; spec styles are not applied there.
- Not done: the /code-review round (context budget). Reviewer should treat this as unreviewed.

## Verified on real data
- Shapes surveyed: no Supabase survey run; the screen reads only my_dancer_edit_v1.avatar_url. Walked both shapes it branches on: avatar null and an own-prefix saved avatar (fixtures from the photo e2e harness).
- Checks run: vitest screens/photo + dancerAppMeEdit (204 pass); new tests fail on unfixed code (14/16); tsc -p tsconfig.app.json 0 errors; eslint screens/photo clean; Playwright walk at 390x844 with stubbed upload, save, delete and a stubbed faceFrame module (refused far, 2nd refusal help, zoom, failed upload then retry); network order upload, upload, save(, delete own old).
- NOT verified: the real MediaPipe frame check on a real face photo; poster look; npm run pre-ship / full lint chain / full e2e; the /code-review round; real phone.

## Phone QA
- Sizes checked: 390x844
- Walked: pick (no photo / saved photo), crop refused (far), 2nd refusal with help link, zoom, zoom save failed then retried to Me; no horizontal scroll.
- Not verified: real phone camera/library picker, iOS Safari, poster look, a real refused or zoomed photo from the detector.

---

# s4b: fixes for review 3367-r1 (BLOCK), ticket dt_cc83047fd2fd

Brief blob e6ba5bb (matches). Files: `PhotoScreen.tsx`, `__tests__/photoFace2.test.tsx`. Nothing in src/components/profile touched.

## What changed (flags.facePhoto2 only; flag off renders and behaves as before)
1. CI: the raw ellipsis and curly apostrophes in photoFace2.test.tsx are now `…` / `’` escapes (S8 passes).
2. Zoom step while Saving: Back is hidden, and Use / Choose another stay disabled. A save that ends after the screen has gone
   (a tab, hardware or browser Back) still lands but does not redirect again (`alive` ref, v2 only). Offline or with no profile,
   "Use this photo" is disabled and dimmed (0.6), and Choose another photo still works. ZoomConfirm only has `busy` (which
   would also turn off Choose another), so PhotoScreen sets that one button after each commit. Better long term: a
   `useDisabled` prop on ZoomConfirm (src/components/profile, not this brief).
3. Refused (specs 3-6): its own card (`photo-refused`) with the h3 title, the v2 rule, the refused crop and the reason, then ONE
   "Choose another photo" (a file input, so it opens the picker straight away). No crop box, slider, Next or second button.
   From the 2nd refusal, the help link. A file the picker cannot use: back to the pick screen with the words.
4. Spec look (dark): no shell h1. The title is the 18px/700 h3 "Add your photo" inside the card (pick, crop, refused). The zoom
   card uses ZoomConfirm's own h3. Buttons sit inside the card (no sticky bar). The section is labelled by aria-label.
   Poster look keeps the h1 and the sticky bar.

## Tests
photoFace2.test.tsx now has 19 tests. Against the s4 PhotoScreen, 9 fail (title, 4 refused cards, 2nd refusal, bad file
from the refused card, Saving lock, offline). All 19 pass against s4b.

## Shared cause found, not fixed (outside the flag)
- Flag off: a save that finishes after the person has left still calls `navigate(returnTo, { replace: true })` (from
  /code-review, low, 1 finding). The brief says flag off must not change. Fix it by dropping `face.v2 &&` from the guard in
  `persist()`.

## Remaining differences from specs 1-6 (walked at 390x844)
- The card is 366 wide (shell gutter 12px); the spec frame is 342. The pick card is 311 tall vs 253 because a Back button
  (with ?return=) sits inside the card. Without ?return= there is no Back.
- Back (with ?return=) is in the pick, crop, refused and zoom cards. It is not in the specs, but focus mode needs it.
- Refused: the help link sits between the reason and the button (spec 6: under the button). It is 15px with the whole line
  underlined (spec: 13px, only "Message us" underlined). Both come from FacePhotoParts, which this brief may not edit.
- The crop step (not in specs 1-6) keeps its instructions line, crop box and slider, with Next and Choose another inside the card.
- The preview (ok) step is not in specs 1-6 and keeps the app card and the sticky bar.
- The offline and loading notes are a separate app card above the spec card.
- Poster look: no spec styles (as before).

## Verified on real data
- Shapes surveyed: no new Supabase survey. The screen reads only my_dancer_edit_v1.avatar_url, and s4 walked both shapes (null, own-prefix URL). s4b walked avatar null (the examples show) through refused far, refused none (2nd, help shown), zoom, offline, and Saving.
- Checks run: vitest src/modules/dancer-app + tests/client/dancerAppReviewFixes.test.ts (121 files, 2804 pass); photoFace2 9/19 fail on unfixed code; tsc -p tsconfig.app.json shows 0 errors in touched files (25 pre-existing ones are in app/routes typegen); eslint screens/photo clean; /code-review low (1 finding, flag-off, recorded above); Playwright walk at 390x844 with VITE_ENABLE_FACE_PHOTO2=true, stubbed faceFrame module, stubbed upload/save/delete (scratch spec, not committed). There is no h1. Title 18px/21px w700; button 332x48 white 700; refused card has 0 buttons and no slider; offline Use disabled, online enabled again; Saving hides Back; browser Back during Saving, then the save lands (upload, save) and the URL stays where they went.
- NOT verified: the real MediaPipe frame check on a real face photo; poster look; npm run pre-ship / the full lint chain / full e2e; real phone; the flag-off late-redirect bug (left as is).

## Phone QA
- Sizes checked: 390x844
- Walked: pick (no photo), crop, refused far, refused none with help link, Choose another from the refused card, zoom, zoom offline (Use disabled) and back online, zoom Saving (no Back) with browser Back; no horizontal scroll.
- Not verified: a real phone's camera/library picker, iOS Safari, poster look, a real refused or zoomed photo from the detector.
