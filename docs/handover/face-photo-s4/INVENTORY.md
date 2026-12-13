# face-photo s4 inventory: controls that save or leave while the photo block is busy

Ticket dt_fdca15b21745. "Busy" = AvatarUpload's `onBusyChange(true)` (face check or upload running).
Flag `facePhoto` ON only; with the flag OFF every row behaves exactly as main.

## 1. Dancer4 inside FinishProfile (dancer gate)

Render chain: `AnimatedRoutes` -> `FinishProfile` -> `AuthGuard` -> `FinishProfileScreen` -> `GlobalLayout` -> card -> `Dancer4Flow` -> `Dancer4Questions` -> `AvatarUpload`.

| Control | File | Saves/leaves | Before (main) | After |
|---|---|---|---|---|
| Next / Finish (submit) | Dancer4Flow.tsx | saves | disabled (slice 2) | unchanged |
| Enter on the form | Dancer4Flow.tsx | saves | blocked (slice 2) | unchanged |
| Back arrow `dancer4-back` | Dancer4Flow.tsx | leaves step | disabled (slice 2) | unchanged |
| Settings link `finish-profile-settings` | FinishProfile.tsx | leaves page | LIVE (page never learned busy) | inert: flow reports busy via new `onPhotoBusyChange`, page's existing `photoBusy` gate applies |
| "Not now" / "Skip for now" | FinishProfile.tsx | leaves | not rendered when gated | n/a |
| GlobalLayout header / nav | GlobalLayout | leaves | live | live (site chrome, out of brief; same as slice 2 form mode) |

## 2. Teacher FinishYourPage, photo step

Render chain: `RoleAreaPage` (teacher, `flags.teacherAdminClaim`) -> `FinishYourPage` -> `FinishSteps` (step `photo`) -> `AvatarUpload`.

| Control | Saves/leaves | Before (main) | After |
|---|---|---|---|
| Show my page `finish-show-page` | saves | disabled while uploading (already passed `onBusyChange`) | unchanged |
| Back `finish-back` | leaves step | LIVE | disabled while busy (flag on) |
| "Edit details" `edit-details`, PrimaryButton in the details card (teacherShare off) | leaves page | LIVE | disabled while busy (fix 1) |
| "Edit details" `edit-details`, quiet link in the details card (teacherShare on, line-up not loaded or something shareable) | leaves page | LIVE | disabled while busy (fix 1) |
| "Edit details" `edit-details` in `TeacherShareCard` (teacherShare on, nothing shareable) | leaves page | LIVE | disabled while busy (fix 1) |
| Line-up event link `lineup-row` (`LineupList`, row with a slug; both teacherShare forms) | leaves page | LIVE | `aria-disabled`, `tabIndex -1`, click prevented while busy (fix 1) |
| "Tell my students" `tell-students` / share icon `lineup-share` | opens share sheet or a NEW tab (`window.open _blank`) | live | live: does not unmount the step |
| "Show all N" `lineup-show-all` | stays on page | live | live |
| Area back link `area-back`, site home link, area bar / Switch pill (AreaFrame) | leaves page | live | live (site header and area tabs: accepted, out of brief) |
| GlobalLayout / router Back | leaves page | live | live (same) |

Render tree (teacher, `flags.teacherAdminClaim`, photo step): `RoleAreaPage` -> `AreaFrame` (header chrome) -> [`TeacherShareCard` if teacherShare] -> details `Card` (meter + `edit-details`) -> `FinishYourPage` -> `FinishSteps` (photo) -> `AvatarUpload` -> `LineupList` -> `SeriesRow`s.
Busy path (fix 1): `FinishSteps` reports `uploading` through optional `onPhotoBusyChange` (released on unmount), `RoleAreaPage` passes it only with the flag on. DJ area never renders `FinishYourPage`, so it never holds.

## 3. Invite join AboutStep

Render chain: `InviteRedeemPage` -> `GlobalLayout` -> `JoinPage` (step `about`) -> `StepFrame` -> `Strip`, `Progress`, `Heading`, `Lead` (no controls) -> `AboutStep` -> `AvatarUpload`.

| Control | Saves/leaves | Before (main) | After |
|---|---|---|---|
| Continue `join-about-save` (submit) | saves | LIVE (no busy passed) | disabled while busy |
| Enter on the form | saves | submits | `save()` returns early while busy |
| JoinPage / StepFrame / Strip / Progress | - | no controls | n/a |
| GlobalLayout header / nav / breadcrumbs | leaves page | live | live (site chrome, out of brief) |

(Not the P3 `PersonFlow.tsx` local `AboutStep`: different component, no photo.)

## Coverage

14 in-screen controls listed across the three items (Dancer4: 3 + settings link; FinishYourPage step: 2; teacher area body around it: 4 leave controls + 2 that do not unmount the step; AboutStep: 2 incl. Enter). Slice 4 first listed 8; review 3126 r1 found the teacher area body rows missing.
All 12 that save or leave wait while busy with the flag on (4 already on main, 4 in slice 4, 4 in fix 1). Tested: all 12 (`AvatarUpload.busy.test.tsx`, `src/modules/areas/__tests__/roleAreaPhotoBusy.test.tsx`).
Left live by design: shared site/area chrome (GlobalLayout header, AreaFrame back link / bar, RoleAreaPage area tabs) and the share controls that do not unmount the step.
