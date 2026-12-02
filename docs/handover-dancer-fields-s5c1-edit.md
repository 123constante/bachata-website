# Handover: dancer fields S5c part 1 (achievement years on the Edit screen)

Brief: `brief/dancer-fields-s5c1-edit:docs/briefs/dancer-fields-s5c1-edit.md` (sha f74d306b). Branch `claude/dancer-fields-s5c1-edit`.

## Done
- Year box per achievement on `/app/me/edit` behind `VITE_ENABLE_DANCER_ACHIEVEMENT_YEARS` (OFF). Checklist items 1-5 done; item 6 run (results below).
- One independent review round + one fix round (a stored list over 4 is shown in full; Save held back until 4).

## Left / next steps
- PR not opened by the worker (no `gh` allowed): open it from this branch with the body below (both PR-body checks exit 0 on it). Add the Vercel preview URL to the body.
- Owner-click walk with the switch on before turning it on in Vercel; then part 2 (public page, hub, template readers).
- tsc run on the final commit of this branch: 0 errors in branch files.

## PR body (checked with check-pr-real-data-verified.mjs and check-pr-phone-qa.mjs, both exit 0)

## Summary
- Dancer fields S5c part 1: a year box beside each achievement on the dancer's own Edit screen (`/app/me/edit`), behind a new switch `VITE_ENABLE_DANCER_ACHIEVEMENT_YEARS` (OFF by default; `screens/edit/achievementYearsFlag.ts`).
- Switch OFF: the screen is unchanged (achievement chips, legacy `achievements` key, never `achievements_dated`).
- Switch ON: up to 4 rows (text max 80 + optional 4-digit year, `inputMode=numeric`), add/remove row, hint "Add the year if you remember it.". Save sends `achievements_dated` (never `achievements`), only when changed. Client year check 1950..this year+1 under the row; server `invalid_achievement_year` (DETAIL = sent index) mapped to the same row; typed rows never lost.
- Parser: `achievements_dated` never null, blank texts dropped, year only when whole, max 4. Draft seeds from legacy texts (year null) when the dated list is empty.
- Review fix: a stored list longer than 4 (old chip input had no cap) is shown in full and Save is held back with a reason until it is down to 4 (no silent drop). Prod max today is 4.
- Beyond the brief's 6 files: `api/errors.ts` (copy/field for the new code, label for the new key) and `tests/client/dancerAppApi.test.tsx` (its pinned list of server error codes).

## Verified on real data
- Shapes surveyed: prod (read-only counts, `dancing_role_details`): 6 dancers have achievements, 6 have `achievements_dated`, 0 with any year, 0 legacy-only, max 4 items, longest text 58 chars. `save_my_dancer_profile_v2` source read: accepts `achievements_dated`, raises `invalid_achievement_year` with DETAIL = index, and when the dated key is sent it sets the text[] from it.
- Checks run: `tests/client/dancerAppMeEditModel.test.ts` table tests (moved prod shape shows empty year boxes; legacy-only seed; untouched sends nothing on/off; flag off sends legacy key; flag on sends dated only; years 1949/1950/now+1/now+2; blank year -> null; 5th row refused; more than 4 stored held back; server error -> row with typed rows kept; parser), `dancerAppApi` + `dancerAppMeEdit` suites, `npx tsc --noEmit -p .` 0 errors, `npm run check:mojibake` clean. `npm run lint` and `npm run check:bundle-budget`: same 4 lint links and same 2 route budgets fail on untouched `main` with identical output (pre-existing, none in dancer files). Full `npm run test:unit`: 5 failing files, all live-DB contract or safe-write sandbox tests, none touched here. One independent review round, one fix round (the >4 case).
- NOT verified: walk on a real signed-in prod account (owner-click walk before release; switch is off); PR checks (worker cannot read them); Vercel preview URL (worker cannot read it).

## Phone QA
- Sizes checked: 390x844 (Playwright, switch ON, mocked RPCs with the moved prod shape).
- Walked: /app/me/edit achievements: two moved rows with empty year boxes, Save disabled untouched; year 1949 -> row error and Save held back; years 2024/2025 + server `invalid_achievement_year` DETAIL 1 -> error under row 2, typed years kept; add to 4 rows -> add disabled with "You can add up to 4 achievements."; remove blanks and save -> payload `{achievements_dated:[...]}` only. Tap targets: year box 76x48, text 196x48, remove 44x44, add 147x44. No horizontal scroll, no page errors.
- Not verified: 360x640 and desktop; switch-OFF screen not re-walked (code path unchanged, covered by tests); real device.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDgEnZz2N1EtUBBNUx
