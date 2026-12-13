# face-photo s3 — inventory and handover

Brief: `brief/face-photo-s3:docs/briefs/BRIEF-face-photo-s3.md`. Ticket dt_a63567bd3216.
Branch `claude/face-photo-s3`. Flag: `flags.facePhoto` (`VITE_ENABLE_FACE_PHOTO`). Flag OFF: callers pass no
`onBusyChange`, so nothing is ever disabled (as main); AvatarUpload's flag-off `handleUpload` is untouched.

## Inventory: every `<AvatarUpload` caller on origin/main (15545d8)

| Caller | Control that saves / leaves (file:line after this PR) | On main while busy | This PR (flag on) |
|---|---|---|---|
| `src/pages/FinishProfile.tsx:247` (form mode) | Save submit `:266`; Enter in the form `onSubmit` -> `save()` `:98` | live: saves without the new photo | disabled; `save()` returns while busy |
| | Skip for now `:275` | live: leaves, photo lost | disabled |
| | Account settings link `:300` (shell, outside the form) | live: leaves | `aria-disabled`, click prevented |
| `src/modules/organiser/claim-link/AboutYouScreen.tsx:74` | Save `:89` (no form, Enter does nothing) | live | disabled |
| | Back `:90`, Skip `:91` | live | disabled |
| | "Save and finish later" link `:92` | live | `aria-disabled`, click prevented |
| `src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx:255` | Next/Finish submit `:260`; Enter `onSubmit` `:206` | live once a photo is set (replacing a photo) | disabled; Enter ignored |
| | Back arrow `:211` | live | disabled |
| | FinishProfile shell settings link (Dancer4 renders inside FinishProfile) | live | **NOT handled**: busy lives inside Dancer4Flow; needs an `onBusyChange` lifted to FinishProfile |
| `src/modules/areas/teacher/finish/FinishYourPage.tsx:177` (reference pattern, out of scope) | Show my page `:183` | already disabled (`uploading`) | unchanged |
| | Back `:186` | live | **NOT handled** (out of scope; same gap) |
| `src/modules/admin-organisers/join/AboutStep.tsx:112` | Save submit `:117` | live | **NOT handled: next slice** per brief |

Coverage: **10 handled / 13 listed** (3 not handled: Dancer4 shell settings link, FinishYourPage Back, AboutStep Save).

## AvatarUpload change
`src/components/profile/AvatarUpload.tsx`: a `phaseRef` ('checking' | 'uploading'). Unmount releases busy only while
CHECKING (nothing follows). Unmounted while UPLOADING: `finally` releases busy after `onChange` (or after a failed upload).

## Tests
`src/components/profile/__tests__/AvatarUpload.busy.test.tsx` (9 tests). Run against main's source: the 4 core
tests fail (busy-after-onChange on unmount mid-upload; each caller's save/leave controls disabled). The mid-check
release test and the 3 flag-off tests PASS on main by design (main already released mid-check; flag-off must equal main).

## Next steps
1. Slice: `admin-organisers/join/AboutStep.tsx` (brief: next slice).
2. Lift Dancer4 busy to FinishProfile's settings link; FinishYourPage Back.
3. Pre-existing eslint error in AvatarUpload.tsx:53 (`busyCbRef.current = onBusyChange` during render, react-hooks/refs) is from s2, not touched here.
