# Claim anyone W1: claim screen

Brief-version: 2
Branch: claude/claim-anyone-screen
Size: 3 files, ~300 lines
Model: opus (claim and sign-in path)
Design: https://claude.ai/artifact/8pVG1Wzvs9CemWJ27a4DLi (approved, frozen)

## Goal
With `CLAIM_ANYONE_ENABLED` on, /claim/teacher-link/:token shows the new claim screen for anyone (dancer, DJ, teacher). Off: exactly today.
Read first (branch claude/claim-anyone-web, via gh api): `plans/FEATURE-claim-anyone.md`. Foundation already on main: `src/modules/teacher-claim/claimAnyoneApi.ts` and `claimAnyoneFlag.ts`.

## What main lacks
- new: no claim screen with photo and roles -- grep: ClaimAnyonePage

## Inventory first
Write INVENTORY.md listing every screen case below and each test, and report the coverage count in the PR body. Do not commit it.

## Files

Only these:
1. `src/modules/teacher-claim/ClaimAnyonePage.tsx` (new)
2. `src/modules/teacher-claim/__tests__/ClaimAnyonePage.test.tsx` (new)
3. `src/modules/teacher-claim/TeacherLinkClaimPage.tsx`: only make the default export render ClaimAnyonePage when the switch is on. The old component's behaviour and hooks stay unchanged. Do not touch routes.

## Screens
Build from `plans/spec-claim/`: claiming, code, proof, err, mine, used, taken, linked, net, rate, nophoto, in, out, wait, sendfail (.md each; CSS, sizes and text exact). Use px sizes. Keep GlobalLayout with buildBreadcrumbs('claim.teacherLink'), noindex, and SEO description "Claim your profile on Bachata Calendar.". Code screens reuse EmailCodeProof unchanged; if it cannot match a spec, say so in the PR.
- Card: photo (dashed circle if none), DJ name if set else display name (then display name under it as the spec shows), roles as "Teacher", "DJ", "Dancer", city. No name: "This person". No "teacher" wording for someone who does not teach.
- Signed out: Create account + "I already have an account" (same /auth hrefs as today, returnTo teacherLinkReturnTo(token)). The old VITE_ENABLE_TEACHER_CLAIM_SIGNUP does not matter here.
- rate_limited: "Too many tries. Try again in an hour."
- After redeemed, or already_linked with ok, go to areaForRoles(redeem roles). Own used link (signed in, peek used): call redeem, on already_linked+ok go to areaForRoles(roles); otherwise "Link not working".

## Failure cases (test each)
Peek throws; redeem throws (error shown, button usable again); taken; already_linked ok false; used; revoked; expired; rate_limited; email_unproven then code proven redeems again; token changes while loading.

## Done
`npx vitest run src/modules/teacher-claim` and `npm run lint` green; one PR, do not merge. Risk line: `risky (claim/sign-in), behind VITE_ENABLE_CLAIM_ANYONE off`.
