# Handover: screen-check fix A round 2 (dt_a03a4217a177)

Branch claude/screen-check-fix-a (continues PR #3470). Brief: brief/screen-check-fix-a v2.

## Done
All five cases match (exit 0): Crop-photo, Offline, Photo-not-saved, City, Photo-compulsory. Name unchanged (match).
- City "Not listed?": cause was font family. The frame's "Bricolage Poster" face is wider than the spec's "Bricolage Grotesque", system-ui; `.poster-signup-q` now uses the spec stack.
- Photo-compulsory face: margin-top 6px; the lead gives 6px back (`p:has(+ .poster-signup-face)`), so y is unchanged. The lead's margin-bottom (12 vs spec 18) is a written exception in the cases file (flex does not collapse, every y matches).
- Crop-photo / Offline / Photo-not-saved: no back link or "8 of 9" on crop and preview (empty 44px top row), circle labelled "Your photo" (visually hidden text, the photo covers it), circle size/position/background, plain 16px slider, 350px content column with the 354px bar, main button pinned at y 756 with the empty `why` line under it, Take another moved under the error line, spec error sentence when a save is dropped (DancerApiError `unknown` on the save stage only; other codes keep their own copy), line heights and margins.
- Back-arrow exceptions kept.

## Files beyond the brief list (named for the PR body)
src/modules/dancer-app/screens/photo/__tests__/PhotoScreen.test.tsx: one assertion flipped (the preview no longer shows "8 of 9"). No new test for the dropped-save sentence: the Photo-not-saved screen-check case covers it.

## Left / next
- PR body not edited: this worker may not run gh. Paste the body below into #3470.
- Not done: the other 15 spec cases (a later batch).

## PR body
## Verified on real data
- Shapes surveyed: none (look-only fix; no prod reads). Screen check uses fake data: a new dancer with name, city, role, year, style set; photo upload and save answered in the browser.
- Checks run: node scripts/screen-check.mjs scripts/screen-check.cases.mjs --spec <spec dir> exit 0 (Name, City, Photo-compulsory, Crop-photo, Offline, Photo-not-saved all match); npx tsc --noEmit 0 errors; vitest for photo, onboarding and screenCheckCompare pass; check:mojibake clean.
- NOT verified: real production data; a real phone; flag-off screens by eye (rules sit under .photo-signup / .poster-signup, which exist only with dancerSignupPoster on).
## Phone QA
- Sizes checked: 390x844 (screen-check Playwright run).
- Walked: Crop-photo, Offline, Photo-not-saved, City, Photo-compulsory.
- Not verified: other widths; keyboard open; safe-area on a real iPhone.
