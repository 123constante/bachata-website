# Brief: front door for organisers, fix batch (Resend countdown on case 37)
Brief-version: 2
Branch: claude/organiser-doors-build
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same branch and same PR (#3571).
Size: 4 files, 60 lines
Design: https://claude.ai/artifact/CSwX1zt1D7oHvgsgvAqmVy (owner said "Build this" 2026-12-22; the mockup is FROZEN).

## Inventory first
Before you change anything read, on your branch: docs/handover/organiser-doors-build.md (row for case 37), src/modules/organiser/shared/components/EmailCodeProof.tsx (the `cooldown` state) and src/modules/organiser/doors/ClaimDoor.tsx (the `already_owned` path that draws the code step again).

## Goal
On case 37 (the sent link, the page already has an owner) the Resend button keeps counting down, as drawn ("Resend in 29s"). Today ClaimDoor draws the code step again, EmailCodeProof mounts again, its countdown starts at 0 and Resend is active at once.

## What main lacks
- extends: the code box keeps its resend countdown when it is drawn again. -- src/modules/organiser/shared/components/EmailCodeProof.tsx

## Files
- src/modules/organiser/shared/components/EmailCodeProof.tsx
- src/modules/organiser/doors/ClaimDoor.tsx
- the unit test file that covers them
- docs/handover/organiser-doors-build.md

## What to build
1. Keep the time left across the redraw. Every other caller of EmailCodeProof behaves exactly as today.
2. A unit test that fails on the current head: send, redraw through `already_owned`, Resend is disabled and shows the seconds left; after the time is up it is active.
3. In the handover: update the case 37 row, one line under "Done".
4. Run the unit tests of the two folders, tsc, eslint on the changed files and `node scripts/check-knip.mjs`.

## Six situations
No new screen and no new save.
- Signed out: unchanged.
- No signal: unchanged; a failed send starts no countdown.
- Reload or Back: unchanged.
- Second save: Resend cannot be tapped again during the countdown.
- Account type: unchanged.
- Off or not loaded: with the switch off every screen is as on main.

## Do NOT touch
Any other screen or word, database, workflows, .env files, prototype folders, the WhatsApp link underline (allowed difference).

## Done when
- The new test fails before the change and passes after it.
- The last commit subject ends with the [worker-done ...] marker.
