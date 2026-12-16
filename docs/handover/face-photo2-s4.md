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
