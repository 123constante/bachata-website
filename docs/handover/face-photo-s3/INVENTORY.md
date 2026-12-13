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

Coverage: **11 handled / 14 listed** (3 not handled: Dancer4 shell settings link, FinishYourPage Back, AboutStep Save).
Site chrome from `GlobalLayout` (header, breadcrumbs, bottom nav) is drawn around every host and is not counted (not handled on any screen).

## Fix 1 (review r1, ticket dt_806cc7c1e633): parents/wrappers of the three screens

| Screen | Parent / wrapper | Its own control that leaves while busy | Fix 1 (flag on) |
|---|---|---|---|
| FinishProfile | none (route page; `GlobalLayout` chrome only) | settings link `:300` (already listed) | unchanged (handled in s3) |
| AboutYouScreen | `self-signup/SelfSignupPage.tsx:147` (`about` step) | **"Save later" link `:95`** (shell footer) | `onBusyChange` lifted from AboutYouScreen; `aria-disabled`, click prevented |
| AboutYouScreen | `claim-link/ClaimLinkPage.tsx:74` | none (its `shell` draws no control on `about`) | n/a |
| Dancer4Flow | `pages/FinishProfile.tsx:188` | shell settings link | **NOT handled** (declared gap, next slice) |

Also in fix 1: AvatarUpload Remove (X) disabled while busy (flag on); AvatarUpload `disabled` prop, set by
AboutYouScreen while its Save runs, so no new photo can be picked mid-save (flag on). Nit 3 (`uploadToR2` timeout) and
nit 1 for FinishProfile / Dancer4Flow are not in scope.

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

## Status at hand-off
- Code head before this doc commit: 20a8ff7. tsc run on 20a8ff7: 0 errors in branch files.
- PR: NOT opened (routine forbids gh api; no other GitHub path). Owner: open a PR from `claude/face-photo-s3` with the body below.
- CI checks per job: none ran (no PR). Local: see body.

## PR body (passes check-pr-real-data-verified and check-pr-phone-qa, exit 0)

## Summary
Face-photo slice 3: with `flags.facePhoto` on, Save and every control that leaves the step wait while AvatarUpload checks or uploads a photo (FinishProfile, claim-link AboutYouScreen, Dancer4Flow). AvatarUpload now releases busy on unmount only while checking; mid-upload it releases after `onChange`. Flag off: identical to main. Inventory + coverage (10/13): `docs/handover/face-photo-s3/INVENTORY.md`.

## Verified on real data
- Shapes surveyed: prod dancer_profiles (read-only count): 178 with a photo (replace-photo case: Save is live and must wait), 128 without; 60 also without first name. Tests cover both (existing photo then new pick).
- Checks run: vitest new file (9) + AvatarUpload/FinishProfile/Dancer4/claim-link/teacher-finish suites (1230 pass); new core tests fail on main source; tsc --noEmit 0 errors; knip clean; check:mojibake clean; npm run lint: 30/36 green, the 6 red links (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid) are equally red on clean origin/main.
- NOT verified: PR CI checks (no PR opened from this worker); flag ON in a real deploy; full test:unit and e2e not run; pre-existing eslint react-hooks/refs error at AvatarUpload.tsx:53 (from s2).
## Phone QA
- Sizes checked: 390x844 not walked in a browser (screens need sign-in and a claim link; no credentials in this worker). Change adds only disabled attributes, no new styles or copy.
- Walked: none in a browser; disabled states asserted in jsdom for all three screens.
- Not verified: 390x844 browser walk of the checking state on FinishProfile, AboutYouScreen, Dancer4 photo step.

## Fix 1 status (dt_806cc7c1e633)
- Code head: db8014e2 (on top of b9dad4689). tsc run on db8014e2: 0 errors in branch files (0 in the whole project).
- Tests: AvatarUpload.busy.test.tsx now 13 (4 new). Against b9dad4689 source: the 3 fix tests FAIL (Save later, Remove X, picker during Save); the flag-off Save later test passes by design. Now 13/13 pass; profile + claim-link + self-signup + pages suites 1241/1241.
- `npx knip` clean (no `npm run knip` script exists); `check:mojibake` clean.
- Verified: jsdom only. Not verified: PR CI checks at this head (no gh in this worker); flag ON in a real deploy; 390x844 browser walk; full test:unit, e2e and full lint chain not run; review nit 4 (unmount-fail test strength) not touched (not in brief).
