# P491 W4b: setup card on the onboarding screens, avatar guard fix

Size: 5 files 200 lines
Branch: `claude/p491-setup-web` (all P491 website slices go on this ONE branch, one PR #3472; do not merge).
Design: https://claude.ai/artifact/E4rSfz7KBcBLn9HXvvektc
Never run `gh api`. Read this brief with `git fetch origin brief/p491-setup-web && git show FETCH_HEAD:docs/briefs/BRIEF-p491-w4b.md`.

## 1. Onboarding load error (only error code `no_profile`)
`src/modules/dancer-app/screens/onboarding/OnboardingScreen.tsx` and `OnboardingV3.tsx`, the `isError` branch:
when `failure.code === 'no_profile'`, show `SetupPromptCard` (`src/modules/setup-profile/SetupPromptCard.tsx`,
reuse as is) instead of the message and the "Message us on WhatsApp" link. Keep "Back to the calendar".
`profile_mismatch` and other errors unchanged. Drop imports that become unused.

## 2. Guard red on this branch
`src/modules/dancer-app/__tests__/journeyGuards.test.tsx` fails on `src/components/profile/AvatarUpload.tsx`
(a hand-drawn `<img>` in the `circle` variant, added by W3d). Draw the saved photo with the already imported
`PersonAvatar` (photoUrl={value}, name={null}, size={186}, loading="eager"): same look inside the 190px circle
with its 2px border. Do NOT change the guard or its allow list.

## Tests
Extend `src/modules/dancer-app/screens/onboarding/__tests__/setupFixes.test.tsx` (or the closest existing
onboarding test): `no_profile` shows the card with the right href and the way out; `profile_mismatch` unchanged.
Run journeyGuards, `AvatarUpload.circle.test.tsx`, the dancer-app and setup-profile tests, `npx tsc`, `npx knip`.

Handover: `docs/handover/p491-w4b.md`, 15 lines max, with "Not verified".
