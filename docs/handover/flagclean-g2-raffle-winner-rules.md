# Handover: flag cleanup G2 — remove `raffleWinnerRules` switch

Brief: `docs/briefs/BRIEF-flagclean-g2-raffle-winner-rules.md` (branch `brief/flagclean-g2-raffle-winner-rules`).
Base: origin/main `b310466`. Branch: `claude/flagclean-g2-raffle-winner-rules`.

## Switch removed
- `raffleWinnerRules` key and its `VITE_ENABLE_RAFFLE_WINNER_RULES` read removed from `src/lib/featureFlags.ts`.
- Entry removed from `scripts/flag-expiry.json` (the blank separator line that followed it is kept, as before).
- ON path kept exactly as live. No copy, CSS or layout change.

## Files (8 files, 20 insertions / 40 deletions)
1. `src/lib/featureFlags.ts` — key + comment removed.
2. `scripts/flag-expiry.json` — entry removed.
3. `src/modules/raffle-win/profile/NameStep.tsx` — `rules` treated as true: `isRealFirstName` check, red border, `aria-invalid`, alert, `onContinue={next}`. `flags` import dropped.
4. `src/modules/raffle-win/profile/PhotoStep.tsx` — face check unconditional; no-face alert unconditional. Other flags (raffleCutout, raffleWinFixes, raffleWinCopyV2) untouched.
5. `src/modules/raffle-win/profile/cutout.ts` — comment only: flag name removed.
6. `src/modules/raffle-win/profile/__tests__/winnerRules.test.tsx` — flag-OFF cases deleted (NameStep and PhotoStep); flag no longer set in mock or `afterEach`; `flag on:` prefix dropped from titles. ON assertions kept.
7. `src/modules/raffle-win/profile/__tests__/facePhotoStep.test.tsx` — `raffleWinnerRules` removed from mock and `Object.assign`.
8. `src/modules/raffle-win/profile/__tests__/photoErrorLog.test.tsx` — **outside the brief's list.** Its `../cutout` mock only provided `cutOutPerson`. With the face check now always on, `hasFace` was undefined there and four upload-failure tests failed. Added `hasFace: async () => true` to that mock. Needed to keep the suite green; no assertion changed.

## Verification (run on the branch, after the last source edit)
- `npx vitest run src/modules/raffle-win` — 22 files, 244 tests passed.
- `node scripts/check-flag-expiry.mjs` — passed (126 flags).
- `npx tsc --noEmit -p .` — 0 errors.
- `npm run check:mojibake` — passed (3632 files).
- `npx eslint` on the 4 touched source files — 1 error, **pre-existing on origin/main, not from this change**: `PhotoStep.tsx:34` `cutUrlRef.current = cut?.url ?? null;` (react-hooks/refs, "Cannot update ref during render"). Not fixed here; the brief says keep the ON path unchanged.

## Skipped / not done
- Vercel env var `VITE_ENABLE_RAFFLE_WINNER_RULES`: not touched (owner/orchestrator removes it after merge).
- `scripts/prepush-check.mjs` does not exist on this branch; the PR-body label check was not run by script.
- `facePhotoStep.test.tsx` still has a describe titled `PhotoStep flag off`; it concerns other switches, so it was left alone.
- Full `npm run lint` and browser walk at 390x844 not run (no UI copy/layout change; ON path unchanged).

## Not verified
- Browser walk at 390x844 against prod-shaped data.
- The preview build for this push.
- Production behaviour after merge (ON path is code-identical in intent; verified by unit tests only).
