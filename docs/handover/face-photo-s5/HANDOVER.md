# face-photo s5: handover

Branch `claude/face-photo-s5`. Brief `docs/briefs/BRIEF-face-photo-s5.md` (branch `brief/face-photo-s5`).
Inventory of exits and spec differences: [INVENTORY.md](INVENTORY.md).

**Done:** all of brief points 1-7, the tests, inventory, the 390x844 walk with the real MediaPipe check in both looks.
**Left:** the PR is not opened. The worker brief forbids `gh api` and porcelain `gh pr` is refused here, so
the PR has to be opened by hand from the body below.
Compare: https://github.com/123constante/bachata-website/compare/main...claude/face-photo-s5
**Next:** open the PR, paste the body, add the Vercel preview URL, then phone-test with
`VITE_ENABLE_FACE_PHOTO=true`.

## PR body

## Summary
- `flags.facePhoto` ON: the dancer photo screen (`/app/me/photo`) shows the rule and three examples on the pick
  card. "Next" renders the crop as before, then judges **that crop** (never the original file).
- Refused (`none`/`many`/`small`/`cut`): stays in the crop, uploads nothing, and shows the shared `FaceRefusal` under
  the zoom slider with the refused crop as the thumbnail and the zoom words. From the 2nd refusal in the visit it also shows the help link.
- `unchecked`: goes to the preview. "Use this photo" checks once more first. A second `unchecked` saves as before.
  A crop that answered `ok` is never checked again, including a retry after an upload or save error.
- While the check runs: "Checking your photo&hellip;" with buttons disabled, and the crop does not move. Back, the tabs and the home link stay live, and an
  answer that arrives after leaving is ignored.
- Logic is in `useFaceCheck.ts` beside the screen. The check is behind `photoScreenDeps.check`. `FaceRule` is untouched (the shared file stays as main,
  dancer-area isolation). The 14px/19.6px rule line comes from a scoped `!important` rule in `posterPhoto.css`.
- Walk fixes: the box scrolls into view (it appeared under the sticky buttons). In the older dark look the box uses
  `tone="dark"`, because `light` red on a dark card was unreadable. The poster look (the spec) keeps `tone="light"`.
- Flag OFF: same as main (test asserts the check is never called and main's words stay).
- Shared cause, not fixed here (outside the brief): `checkFacePhoto` reports every refusal at `error` level
  (`src/lib/facePhoto.ts:152`), so an ordinary group photo is logged as an error.

## Verified on real data
- Shapes surveyed: prod `dancer_profiles` (read-only counts): 176 with an own-host photo (media.bachatacalendar.co.uk), 128 with no photo, 2 with a foreign URL (unsplash). All three are covered by the existing fixture shapes the screen tests use (completeAllExtras, emptyStub, adminUnclaimedPhotoless, plus the legacy foreign photo in photo.spec.ts).
- Checks run: vitest `src/modules/dancer-app/screens/photo/` + `src/components/profile/__tests__` (179 passed). New flag-on tests fail on main (14 of 15; the flag-off one passes on both). `npx tsc --noEmit -p .` zero errors. `npm run check:mojibake` clean. `npm run lint`: 6 links red, the same 6 red on origin/main (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid), none touch these files. `photo.spec.ts` e2e: 5 pass, the offline test fails on main too.
- NOT verified: a real photo that answers `ok` with the real model in the browser (the walk image is a drawn gradient, so the real check refused it as `none`; the `ok` path is covered by unit tests). The Vercel preview URL was not read (no `gh api` allowed). Full `npm run pre-ship` and the full e2e gate were not run.

## Phone QA
- Sizes checked: 390x844 (Playwright, Chromium, poster look and dark look, `VITE_ENABLE_FACE_PHOTO=true`).
- Walked: pick (rule + three examples above the words), crop, Next shows "Checking your photo&hellip;" disabled with Back live, the real MediaPipe check refuses, the box appears under the zoom slider and scrolls into view, a 2nd Next shows the help link, Back to setup leaves with no upload. No horizontal scroll.
- Not verified: a real phone, the accepted preview with a real face, the unchecked re-check at Use this photo in a browser (unit-tested only).

## Fix 1 (disabled ghost buttons look live)
- `data-checking` marker on `photo-crop-another` and `photo-another` while the face check runs; one rule in `posterPhoto.css` gives them spec 07 colours. Plain `:disabled` and `saving` untouched.
- Tests in `photoFaceCheck.test.tsx` failed on the unfixed code (2 of 3 new), pass now; photo folder 110/110.
- NOT verified: the 390x844 browser walk with computed colours (not run in this worker); `review-3127-r1` branch was not on origin, so the review Blocker text was taken from the brief. Full pre-ship not run.
