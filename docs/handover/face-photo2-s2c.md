# Handover: face-photo2 s2c (upload box matches the mockup)

Brief: `brief/face-photo2-s2c:docs/briefs/BRIEF-face-photo2-s2c.md` (blob a42a6d4). Branch `claude/face-photo2-s2c` from origin/main f2e0eaa (has #3356).
Ticket dt_a7b097118e49. No PR opened by this worker (owner opens it); body below.

## Status
All four fixes done, tests added, pushed. Nothing left open in the brief.

## Notes for the reviewer
- Files: 6, not the brief's 5. `ZoomConfirm.test.tsx` pinned `objectFit: 'contain'`, the value fix 3 removes; that one assertion now pins `'cover'`.
- `AvatarUpload.facePhoto2.test.tsx`: the "both switches on" test mounted with a saved photo and expected the examples. Spec 12 says that is wrong, so it now mounts with `value: ''`.
- Fix 1 changes the `facePhoto2` branch only. The `facePhoto` (v1) branch still uses `!accepted` (review 3356-r2 note: same pattern there). It is left alone because the brief says flag off changes nothing.
- Fix 4: `judgeFrame` now refuses `one-small` whenever `faces === 2` and fewer than 2 boxes, after the `too-many` and `cut` checks. Two rows in `faceFrame.test.ts` that pinned the old intent ("couple, one person: the one-face rules" = ok, and "couple, one person far" = far) now expect `one-small`. One-face mode is unchanged: a row pins the same photo still zooming with `faces: 1`.
- Callers of AvatarUpload were not touched.
- `.githooks/pre-push` and `pre-commit` are not executable in this container, so git skipped them. `/code-review` (low) ran and found nothing, but no review stamp was written.

## Verified on real data
- Shapes surveyed: none in the DB. The change is client-only: no query, RPC or table read. The shapes that matter are the box states: no saved photo, saved photo, saved photo refused, Remove, refusal with no photo, and a portrait original (300x900) in the zoom confirm. Each one is in a test or the browser walk.
- Checks run: `vitest run src/components/profile src/lib/__tests__/faceFrame.test.ts` 162/162 passed. Without the source fix, 6 fail: the 3 new couple rows, the examples test, the button test and the ZoomConfirm size test. `tsc --noEmit -p tsconfig.app.json`: no errors in the touched files. `eslint` on the touched files: clean.
- NOT verified: real photos through MediaPipe in a browser (fix 4 is covered by the pure `judgeFrame` unit test only). The full `npm run lint` chain, `pre-ship`, and e2e were not run. PR CI is not seen yet.

## Phone QA
- Sizes checked: 390x844
- Walked: a throwaway Vite harness (not committed), flag on, dark card 342 wide. Spec 11, empty: examples shown, and "Upload Photo" is transparent with a 1px rgb(119,119,119) border, text rgb(245,245,245), 48 high. Spec 12, saved photo: no examples. Remove: examples back. Specs 13/20: a 300x900 portrait original renders as a 90x90 square, cover-filled, radius 10. No page errors, no sideways scroll.
- Not verified: inside the real callers' pages and theme, a real phone, the light tone, the iOS picker, the Vercel preview.

---

## PR body

### face-photo2 s2c: upload box matches the mockup

Behind `facePhoto2` only. With the flag off nothing changes.

1. The four examples show only when there is no saved photo (specs 12/14 show none). They come back after Remove.
2. "Upload Photo" is see-through with a #777 border (specs 11-22).
3. ZoomConfirm: "Your photo" is a filled 90x90 rounded square. A portrait original no longer shows as a narrow strip (specs 13/20).
4. `judgeFrame`: couple mode with one face detected refuses `one-small`. It never passes or zooms that one face under "your faces". One-face mode is unchanged.

Tests for 1, 2 and 4 fail without the fix.

## Verified on real data
- Shapes surveyed: none in the DB (client-only change, no queries). Box states (empty, saved, saved+refused, Remove, refused with no photo, portrait original) are covered by tests and the browser walk.
- Checks run: vitest profile + faceFrame 162/162 (6 fail with the source fix reverted). tsc has no errors in the touched files. eslint on the touched files is clean.
- NOT verified: real photos through MediaPipe; the full lint chain, pre-ship and e2e; PR CI.

## Phone QA
- Sizes checked: 390x844
- Walked: harness, flag on, dark. Empty box (examples and see-through button), saved photo (no examples), Remove (examples back), zoom confirm with a 300x900 original (90x90 cover). No errors, no sideways scroll.
- Not verified: the real caller pages, light tone, a real phone, the Vercel preview.
