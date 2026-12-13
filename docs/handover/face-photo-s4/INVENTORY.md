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
| RoleAreaPage tabs / header / GlobalLayout nav | leaves page | live | live (shared area chrome, out of brief) |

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

8 in-screen save/leave controls listed across the three items (Dancer4: 3 + settings link; FinishYourPage: 2; AboutStep: 2 incl. Enter).
All 8 wait while busy with the flag on (4 already on main, 4 new in this slice). Tested: all 8 (`AvatarUpload.busy.test.tsx`).
Left live by design: shared site/area chrome (GlobalLayout header, RoleAreaPage tabs), 3 rows, same as slice 2.
