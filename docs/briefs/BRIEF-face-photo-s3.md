# BRIEF face-photo s3: Save waits while a photo is being checked

Size: 5 files, 150 lines. Branch: `claude/face-photo-s3` from origin/main. Open one PR. Do not merge.

## Why
With `flags.facePhoto` on, `AvatarUpload` checks a photo for up to 8 seconds before uploading. Callers that let the person press Save during that time lose the new photo without a word.

## First step: inventory
Write `docs/handover/face-photo-s3/INVENTORY.md`: every `<AvatarUpload` caller on origin/main, each control on that screen that saves or leaves the step (file:line), and what it does today while busy. End the handover with a coverage count (handled / listed). The inventory doc and handover do not count in Size.

## Change (flag ON only; flag OFF must behave exactly as main)
1. `src/pages/FinishProfile.tsx`, `src/modules/organiser/claim-link/AboutYouScreen.tsx`, `src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx`: pass `onBusyChange={flags.facePhoto ? setPhotoBusy : undefined}` and disable every control that would save or leave the step while `photoBusy`. The reason is already on screen ("Checking your photo" / "Uploading..."). Enter key must not submit either. Follow the pattern in `src/modules/areas/teacher/finish/FinishYourPage.tsx`.
2. `src/components/profile/AvatarUpload.tsx`: today unmount releases busy even when an upload is still running, then `onChange` fires later. Release on unmount only while CHECKING (nothing will follow). While UPLOADING, release busy after `onChange`, mounted or not.
3. One new test file `src/components/profile/__tests__/AvatarUpload.busy.test.tsx` (or the callers' existing harness if one already renders them): busy stays true until after `onChange` on unmount mid-upload; released on unmount mid-check; each of the three callers' save control is disabled while busy. Each test must fail on main.

## Not in scope
`admin-organisers/join/AboutStep.tsx` (next slice, note it in the handover), dancer PhotoScreen, PersonFlow PhotoStep, raffle PhotoStep.

## Design
Owner-approved mockup, spec `docs/design/face-photo-s2-spec.md` (branch brief/face-photo-s2), case 14: the checking state. No new screens, copy or styles; a disabled button looks as each screen already draws it.
