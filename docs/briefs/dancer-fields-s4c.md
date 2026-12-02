Branch: claude/dancer-fields-s4c-bio-1200
Size: 5 files, 90 lines
Brief-version: 2

## What main lacks
- extends: the dancer's own edit screen and fake backend still cap bio at 280; the prod DB CHECK `dancer_profiles_bio_len_1200_chk` and both save RPCs (save_my_dancer_profile_v2, admin extras save) already accept 1200 (owner click 2026-12-01, S4a admin#2712 merged). -- grep: BIO_MAX = 280

## Files
- src/modules/dancer-app/screens/me/model.ts
- src/modules/dancer-app/api/errors.ts
- src/modules/dancer-app/api/fakeBackend.ts
- tests/client/dancerAppMeEdit.test.tsx
- tests/client/dancerAppMeEditModel.test.ts

## Goal
Dancer bio limit 280 -> 1200 on the site (dancer fields S4c). Flag: none (a limit raise; the server already allows it). Do NOT touch DancerPageM1.tsx BIO_CLAMP_CHARS (display clamp, separate), fixtures.ts, or any admin file.

## Checklist
1. `model.ts:33` `BIO_MAX = 1200`. Line ~260 copy 'keep it under 280 characters' -> build it from BIO_MAX (no literal number).
2. `errors.ts:34` bio_too_long copy: 'Your bio can be up to 1200 characters.' (use the same constant if the file can import it without a cycle; otherwise literal 1200).
3. `fakeBackend.ts:97` `v.length > 280` -> 1200 (import BIO_MAX if no cycle).
4. Tests: `dancerAppMeEdit.test.tsx` bio boundary 1199 / 1200 / 1201 (counter shows `n/1200`, error text matches /1200/); `dancerAppMeEditModel.test.ts` 'bio 1200' valid, 1201 invalid. Test names must say what they hold.
5. Typed input is never lost on a bio_too_long error (existing behaviour; keep and assert in one test).
6. Run: `npm run test:unit` on the two files, `npm run lint`, `npm run check:bundle-budget` (adds 0 bytes).

## Verified on real data (PR body)
Shapes: prod dancer bios today are 9 non-empty, 8 just copied from Description by S4a (some over 280). Say which tests cover a bio over 280 saving. Not verified: browser walk at 390x844 (owner-run walk before release; no flag).

## Rules
Push once. One PR. Bot-authored PR. Stopping rule: one independent review, one fix round.
