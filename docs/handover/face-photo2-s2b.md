# Handover: face-photo2 s2b (dancer callers hold Save during the new photo check)

Ticket dt_3ab6298d520c. Branch `claude/face-photo2-s2b` from origin/main (f2e0eaa, has #3356). Brief: `brief/face-photo2-s2b:docs/briefs/BRIEF-face-photo2-s2b.md`.

## What changed
Every `flags.facePhoto` gate that holds saving or leaving now reads `flags.facePhoto || flags.facePhoto2`:
- `src/modules/admin-organisers/join/AboutStep.tsx`: `onBusyChange`
- `src/modules/organiser/claim-link/AboutYouScreen.tsx`: `onBusyChange` and `disabled`
- `src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx`: `onBusyChange`
- `src/pages/FinishProfile.tsx`: `onBusyChange` (single form) and `onPhotoBusyChange` (Dancer4Flow host)
With both flags off the expressions are false, so nothing changes.

Test: `src/components/profile/__tests__/facePhoto2.callersHoldSave.test.tsx`. With facePhoto2 only, AboutYouScreen and AboutStep hold Save while the photo stub says busy and free it once the stub says idle. With both flags off, Save stays live. Run against the unfixed code: the 2 facePhoto2 cases FAIL. With the fix: 4/4 pass.

## Shared cause, NOT fixed here (outside the brief)
- `src/modules/organiser/self-signup/SelfSignupPage.tsx:148` passes `onBusyChange` to AboutYouScreen only on `flags.facePhoto`. With facePhoto2 alone, AboutYouScreen holds its own buttons, but the page's own "Save later" link does not wait. This is a one-token fix. Recommend adding it to the next slice.
- `src/modules/areas/shared/RoleAreaPage.tsx` (`hold` and `onPhotoBusyChange`), FinishYourPage and TeacherProfileCheck: the teacher screens, left for the next slice as the brief says.
- I did not touch AvatarUpload, ZoomConfirm or faceFrame, as the brief says.

## PR body

Dancer callers of `AvatarUpload` now hold Save, Back, Skip and leave links while the photo check runs when `facePhoto2` is on alone, not only when `facePhoto` is on. Four files, one gate expression each (`flags.facePhoto || flags.facePhoto2`), plus one test file. Both flags off: no change.

Shared cause outside this brief: `SelfSignupPage.tsx:148` (the leave link of the page around AboutYouScreen) and the teacher screens (RoleAreaPage and others) still gate on `facePhoto` only. Those are for the next slice.

## Verified on real data
- Shapes surveyed: prod `dancer_profiles` (read-only, counts only). 336 rows in total. 145 have no photo, so they will see the upload box on these screens. 67 have no first name and 56 have no city, so multi-field forms (Save held by missing fields as well as by the photo) are common. 191 already have a photo (the replace path).
- Checks run: new test fails on unfixed code (2 failed) and passes with the fix (4/4). Vitest across the join, claim-link, onboarding, pages and profile folders: 95 files, 2141 tests, all passed. `tsc --noEmit -p tsconfig.app.json`: zero errors in touched files. eslint on touched files: clean. One /code-review round (low): one finding, SelfSignupPage, which is outside the brief and named above.
- NOT verified: Dancer4Flow and FinishProfile are not covered by the new test. Their change is the same one-token gate and their hold logic (`photoBusy`) is unchanged, but no test proves it. I did not run `npm run pre-ship` or the full `npm run lint` chain or the e2e specs. There was no browser walk with the real AvatarUpload and facePhoto2 env on.

## Phone QA
- Sizes checked: 390x844 (not walked in a browser in this run; the diff adds no layout or markup)
- Walked: none in a browser. The behaviour is proven in jsdom with a stubbed AvatarUpload.
- Not verified: a real phone or browser walk of /finish-profile, the claim link About-you screen, the join invite About step or the dancer4 onboarding with VITE_ENABLE_FACE_PHOTO2=true, picking a photo and tapping Save during the check or zoom step.
