# P491 W3d: photo circle is the upload; "Not listed?" line as spec

Size: 5 files 200 lines
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc
Build from: `docs/design/setup-profile/SPEC.md` (on the branch): screens Photo and City.
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w3d.md`.

## 1. Photo screen
Today `PosterQuestions.tsx` shows a `.face` "Tap to add" circle with the old `AvatarUpload` box under it. The spec
shows the circle only: the circle IS the upload.
- Add an opt-in prop to `src/components/profile/AvatarUpload.tsx` (e.g. `circle`). Without it, every existing
  caller renders byte for byte as before (the snapshot test in `AvatarUpload.facePhoto.test.tsx` passes unchanged).
- With it: one 190px `.face` circle that opens the file picker (the file input covers it; keyboard reachable, with
  an accessible name). No "Upload Photo" button, no "Recommended" line, no `FaceRule`, no `FaceExamples`.
- Same handlers and checks under every flag (`facePhoto2`, `facePhoto`, neither). No second copy of upload logic.
- Inside the circle: "Tap to add" / "Checking your photo&hellip;" / "Uploading..." / the chosen photo (cover).
  With a photo, the existing Remove control sits on the circle; tapping the circle picks another.
- Keep the refusal block, couple tick and zoom-confirm step, shown under or instead of the circle as today.
  The picker input must still be reachable for "Choose another" from the zoom step.
- Busy, disabled and Back-blocking behaviour unchanged. A long refusal or zoom step scrolls; Continue stays
  reachable at 390x664 and 360px wide.

## 2. City screen
"Not listed? Message us and we add your city" uses the spec look (`.why`, margin `0 0 12px`), not `.q`.
It stays a real button, 44px minimum tap height, same action.

## Tests
Extend `PosterQuestions.test.tsx` and add `circle` cases to an AvatarUpload test: circle opens the picker, checking
and uploading text, photo and Remove, refusal shown, zoom step "Choose another". Add the photo rows to
`INVENTORY.md` (remove the old "controls sit below it" deviation).
Run the unit tests, `npx tsc`, `npx knip` and the lint chain; report any red with its output, and say for each
red lint link whether it is also red on origin/main.

Handover: `docs/handover/p491-w3d.md`, 15 lines max, with "Not verified".
