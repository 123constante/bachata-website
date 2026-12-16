# Handover: face-photo2 s2d (teacher and sign-up callers)

Ticket: dt_37a7ca5d8041. Brief: `brief/face-photo2-s2d` `docs/briefs/BRIEF-face-photo2-s2d.md` (blob a00868b, verified).
Branch: `claude/face-photo2-s2d` from origin/main d0b3814. No PR opened by this worker.

## What changed (5 files)
- `src/modules/organiser/self-signup/SelfSignupPage.tsx`: AboutYouScreen `onBusyChange` is wired when `flags.facePhoto || flags.facePhoto2`, so "Save later" waits while the photo is busy.
- `src/modules/areas/shared/RoleAreaPage.tsx`: `hold` and FinishYourPage's `onPhotoBusyChange` both gate on `facePhoto || facePhoto2`.
- `src/modules/areas/teacher/finish/FinishYourPage.tsx`: Back is disabled while uploading under either flag; `AvatarUpload` gets `allowCouple`.
- `src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx`: `AvatarUpload` gets `allowCouple` (its save was already held by `photoBusy` with no flag gate).
- New test `src/modules/areas/__tests__/facePhoto2.teacherSignupCallers.test.tsx` (10 cases).

AvatarUpload, ZoomConfirm and faceFrame were not touched.

## Dependency on s2b
`SelfSignupPage` passes `onBusyChange` to `AboutYouScreen`, but AboutYouScreen still gates its OWN AvatarUpload `onBusyChange` on `flags.facePhoto` only. Branch `claude/face-photo2-s2b` changes AboutYouScreen. Until s2b merges, with only facePhoto2 on the sign-up "Save later" hold is wired but never told busy. The test stubs AboutYouScreen, so it proves this file's part only.

## Lint chain
`npm run lint`: 34/40 green. The 6 red links (`check:onboarding-write-doors`, `check:no-social-word`, `lint:architecture`, `check:rpc-typing`, `check:wallclock-brand`, `check:journey-grid`) also fail on origin/main d0b3814, and none of them names a file this change touches. They were red before this change.

---

## PR body

Brief face-photo2-s2d: with only `flags.facePhoto2` on, the teacher area (Finish your page) and organiser self sign-up hold leave/save while the photo block is busy, the same way `facePhoto` does. Both teacher photo screens (Finish your page, teacher profile check) pass `allowCouple`. With both flags off, nothing changes.

Needs s2b (AboutYouScreen) before the sign-up hold works end to end with only facePhoto2 on.

## Verified on real data
- Shapes surveyed: read-only counts on prod: `dancer_profiles` 338 rows, 146 with no avatar (these people see the teacher photo step); `teacher_profiles` 0 rows. This change gates on flags only and reads no new data.
- Checks run: new test file 10/10 green with the fix and 6/10 red without it (all 4 facePhoto2 holds plus both allowCouple checks; the 4 both-flags-off cases pass on both); `vitest src/modules/areas src/modules/organiser/self-signup` 26 files / 409 tests green; `tsc -p tsconfig.app.json` shows zero errors in touched files; `npm run lint` 6 red links, all also red on origin/main; `/code-review` one round (low), no findings.
- NOT verified: `npm run pre-ship` did not finish within the worker's 10-minute limit and was killed, so it has no result. No browser walk. The sign-up hold end to end waits on s2b.

## Phone QA
- Sizes checked: 390x844 not walked in a browser (layout is unchanged: only a flag condition and one prop changed)
- Walked: none in a browser; flows covered by jsdom tests (teacher area Finish your page photo step, teacher profile check, organiser self sign-up About you)
- Not verified: the real AvatarUpload couple option on a phone; owner phone test pending
