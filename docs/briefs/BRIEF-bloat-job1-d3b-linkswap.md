# BRIEF bloat job 1, D3b: last five organiser-home links go straight to the area home

Size: 5 files, 40 lines (plus test edits under 40 lines).
Branch: `claude/bloat-job1-d3b-linkswap` (NEW, from current `origin/main`). One PR. No force-push. No database, no money, no migration.

Never run `gh api`. Read this brief with:
`git fetch origin brief/bloat-job1-d3b && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-d3b-linkswap.md`.

## Why
D3 (website#3019, merged) swapped five links from `ORGANISER_HOME_PATH` (`/account/o`, now only a redirect) to `ORGANISER_AREA_HOME_PATH` (`src/lib/accountRouting.ts:48`: `/account/p3` with the P3 flags on, else `/account/o`). Five more call sites still use the old constant and take an extra hop. Same swap. No visible change with P3 flags off.

## Do
Swap the link target to `ORGANISER_AREA_HOME_PATH` (import from `@/lib/accountRouting`, drop the now-unused `ORGANISER_HOME_PATH` import, keep other names in the same import line) in exactly:
1. `src/modules/dancer-app/screens/tickets/TicketsScreen.tsx` (line 54)
2. `src/modules/dancer-app/shell/profileSheet.tsx` (line 43, `organiserHref`)
3. `src/modules/organiser/claim-link/AboutYouScreen.tsx` (line 89)
4. `src/modules/organiser/claim-link/ClaimLinkPage.tsx` (lines 95, 100)
5. `src/modules/organiser/self-signup/SelfSignupPage.tsx` (lines 92, 123, 157)

Do NOT touch `Account.tsx`, `accountRouting.ts`, `auth-otp-routing.ts`, `DancerHome.tsx` (already correct): out of scope.
Seam guard: `scripts/check-dancer-area-isolation.mjs` runs on PRs touching `src/modules/dancer-app/`. Run it (`DANCER_ISOLATION_BASE=origin/main node scripts/check-dancer-area-isolation.mjs`). If it names TicketsScreen/profileSheet-neighbour files that are not seams, add ONLY the changed non-dancer-app files and their test files to `seams` + `seamNotes` in `scripts/dancer-area-isolation-allowlist.json` (note text: "bloat job 1 D3b: organiser link target swap only"), as D3 did. Keep CRLF line endings of that JSON.
Fix existing tests that assert the old href for these links; do not delete tests. The existing tests run flags off, where both constants are equal, so ADD one test that stubs the P3 + self-serve flags ON (same env-stub technique as `src/lib/__tests__/p3Landing.matrix.test.ts`) and asserts at least the TicketsScreen and SelfSignupPage links equal `/account/p3`; reverting the swap must fail it.

## Done when
- `npx tsc -p tsconfig.app.json --noEmit`: 0 errors; `npx vitest run src/modules/organiser src/modules/dancer-app src/lib/__tests__` green; isolation check OK.
- `npm run check:mojibake` clean.
- PR body from the template with real "Verified on real data" and "Phone QA" blocks (say not walked on a phone if so).
- Handover `docs/briefs/HANDOVER-bloat-job1-d3b-linkswap.md` goes on the branch only if the isolation guard allows it; else put it in the PR body. Last commit subject ends `[worker-done dt_XXXX]` with the ticket id from your prompt.
