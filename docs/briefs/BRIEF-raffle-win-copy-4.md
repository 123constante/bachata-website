# BRIEF: raffle winner copy trim 4 (raffle sign-in email and code screens)

Brief-version: 2

Repo: Website. Branch: claude/raffle-win-copy-4. One PR. Rides the existing switch raffleWinCopyV2 (VITE_ENABLE_RAFFLE_WIN_COPY_V2, on main, default OFF).
Size: 4 files, 60 lines max.
Design: owner journey page https://claude.ai/artifact/3cp8oS1BPTCPEG2cLKsVnU (owner pasted edits). Owner "build this" 2026-12-02. Sign-in screens: change words only, no logic change.
Worker rule: NEVER run `gh api`. Read this brief with `git fetch origin brief/raffle-win-copy-4 && git show FETCH_HEAD:docs/briefs/BRIEF-raffle-win-copy-4.md`.

## Files
- src/pages/Auth.tsx
- src/components/MagicLinkConfirmation.tsx
- src/modules/dancer-app/screens/onboarding/__tests__/neonAuthScreens.test.tsx
- tests/client/AuthNeonRaffleOnly.test.tsx

## What main lacks
- With raffleWinCopyV2 on, the raffle email screen still says "Where do we send your code?" and "No password. We email you 8 digits." and the code screen still says "Open it on this phone and type the 8 digit code we sent." -- grep: raffleWinCopyV2 in Auth.tsx

## Behaviour when flags.raffleWinCopyV2 is ON
Import `flags` from '@/lib/featureFlags' (same as src/modules/raffle-win/screens/WonScreen.tsx). Only inside the existing `raffleClaim` branches:
- Auth.tsx (~line 557-558, neon email screen): h2 "Enter your email"; sub "No password. We email you 8 digits code."
- MagicLinkConfirmation.tsx (~line 280, branch `DANCER_ONBOARDING_V3_ENABLED && raffleClaim`): sub "Type the 8 digit code we sent." (heading "Check your email" unchanged).
Keep Terms/Privacy text, consent, handlers, validation and every other string unchanged. Non-raffle sign-in screens must not change.
OFF = today's output byte for byte.
Use HTML entities in JSX; no raw unicode punctuation.

## Tests
Add tests in the two existing test files (flag-mocking pattern as in src/modules/raffle-win/__tests__/winPolish.test.tsx): v2 ON -> new strings present and old absent on the raffle screens; v2 OFF -> old strings present; non-raffle sign-in unchanged with v2 ON. Existing assertions stay green unchanged.

## Done when
`npm run test:unit -- src/modules/dancer-app/screens/onboarding tests/client/AuthNeonRaffleOnly.test.tsx`, typecheck, `npm run check:mojibake` green. PR body with the exact "Verified on real data" block and an honest "Not verified (flag off in prod, no browser walk yet)".
