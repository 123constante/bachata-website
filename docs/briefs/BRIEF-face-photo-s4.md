# BRIEF face-photo s4: the last three screens wait for the photo check

Size: 5 files, 120 lines. Branch: `claude/face-photo-s4` from origin/main. Open one PR. Do not merge.

## First step: inventory
Write `docs/handover/face-photo-s4/INVENTORY.md`: for the three items below, open the screen AND every parent/wrapper that renders it, and list each link or button that saves or leaves while the photo block is busy. End with a coverage count. The doc does not count in Size.

## Change (flag `facePhoto` ON only; flag OFF exactly as main)
1. Dancer4 inside FinishProfile: the shell's settings link (`src/pages/FinishProfile.tsx`) stays live while `src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx` is busy. Lift busy to the page and make the link inert, as the form-mode link already is.
2. `src/modules/areas/teacher/finish/FinishYourPage.tsx`: the Back button on the photo step is disabled while the photo is busy.
3. `src/modules/admin-organisers/join/AboutStep.tsx`: pass `onBusyChange`; disable Save and every control that leaves (check its parents) while busy; Enter must not submit.
4. Add tests to `src/components/profile/__tests__/AvatarUpload.busy.test.tsx`, or one new test file if the harness differs; each must fail on main.

## Design
Spec `docs/design/face-photo-s2-spec.md` (branch brief/face-photo-s2), case 14: the checking state. No new screens, copy or styles.
