# Handover: Claim anyone W3, People waiting (dt_b56a731475e4)

Branch: claude/claim-anyone-people. Done: the 4 briefed files, 26 new tests, typecheck 0 errors (npm run typecheck), mojibake clean.

Left / next steps:
- Open the PR from this branch (this worker may not use gh api); paste the body below. Read the Vercel preview URL into it.
- Browser walk at 390x844 as an admin on the preview with VITE_ENABLE_CLAIM_ANYONE=true and VITE_ENABLE_TEACHER_ADMIN_CLAIM=true.
- INVENTORY.md was not committed (brief); coverage is listed in the body.

## PR body

Claim anyone W3: People waiting. With `VITE_ENABLE_CLAIM_ANYONE` on, /admin/teachers-unclaimed lists every unclaimed person (any role or none) with search by name or DJ name. Off: exactly today (old page body untouched; a test proves the people list is never asked for).

Risk: risky (claim links), behind VITE_ENABLE_CLAIM_ANYONE off

Files (4, as briefed): new `AdminPeopleWaitingPage.tsx` + its test; `AdminTeachersUnclaimedPage.tsx` default export picks the page by the switch (one line); `siteIa.ts` adds `admin.peopleWaiting` "People waiting" (same path), old entry kept. No routes touched.

Inventory coverage: 12 of 12 briefed screens (list, lobo, loading, loaderr, empty, share, copied, rowerr, busy, noaccess, checking, checkerr) each have a test, plus switch off/on, signed-out wall, no-roles row, name rules (26 tests in the new file).

## Verified on real data
- Shapes surveyed: prod stsdtacfauprzrdebmzg, read-only counts on the same WHERE as admin_unclaimed_people_v1 (the RPC itself refuses non-admin callers): 122 unclaimed (under the 200 cap); roles teaching 59, dancing+teaching 31, all three 18, dancing+djing 5, djing 3, dancing 3, no role 2, djing+teaching 1; DJ names 6 (2 equal to the display name); no city 19; no photo 45; pair 40; no name 0; longest "DJ (name)" 43 chars (wraps, not truncated). Every one of these shapes is a row in the test matrix.
- Checks run: npx vitest run src/modules/teacher-claim (4 files, 93 tests green); npm run typecheck 0 errors; npm run check:mojibake clean; npm run lint: 6 links red (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, wallclock-brand, journey-grid) which are equally red on untouched main and name none of these files.
- NOT verified: the RPC answer itself as an admin (needs an admin session); share sheet and clipboard on a real phone; the CI jobs on this PR (PR not opened from this worker).
## Phone QA
- Sizes checked: 390x844 not walked in a browser; sizes are px from the spec (rem shrinks on phones).
- Walked: none in a browser; every screen state is covered by jsdom tests only.
- Not verified: a 390x844 browser walk (needs an admin sign-in on a preview with VITE_ENABLE_CLAIM_ANYONE and VITE_ENABLE_TEACHER_ADMIN_CLAIM on).

Preview: Vercel builds one for branch claude/claim-anyone-people (URL not read from this worker: no gh api).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiB9tqx3J9w1PsLLMtp
