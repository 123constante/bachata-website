# BRIEF bloat job 1, slice B: delete 6 unreachable money-class files

Size: 10 files, 700 lines (about 650 deleted, about 50 edited).
Branch: `claude/bloat-job1-sliceb-money-delete` (NEW, from current `origin/main`). One PR. No force-push. No database, no migration, no flag, no env change. Money-class path set: a deep review follows, so keep the diff exactly this.

Never run `gh api`. Read this brief with:
`git fetch origin brief/bloat-job1-sliceb && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-sliceb-money-delete.md`.

## Why
Slice B of the bloat audit. Six files have no production importer on origin/main (checked by two independent greps, incl. dynamic/string imports, app/, scripts, e2e). Nothing user-visible changes. Owner chose this slice and "Build this: Pro" on 2026-12-11.

## Delete (whole files)
1. `src/pages/PromoCodes.tsx` (no route)
2. `src/hooks/usePublicPromoCodes.ts` (only caller is #1; it calls rpc `get_public_promo_codes`, which is NOT dropped here)
3. `src/modules/event-page/bento/StickyTicketButton.tsx`
4. `src/modules/event-page/sections/EventTicketsSection.tsx`
5. `src/components/TicketCard.tsx`
6. `src/modules/organiser/p3/dash/DashView.tsx`
Do NOT touch `src/modules/dancer-app/screens/tickets/TicketCard.tsx` (live), `.github/automation/money-set.json`, `tests/automationMoney.test.ts` (they pin path globs, not existence; both must stay byte-identical to main), `EventStickyActionBar.tsx`, `db-contract-check.yml` comments, `dashModel.ts`, `shareLinks.ts`, `homeClock.ts`, `pastNights.ts` (all still have live importers).

## Edit tests (cut only cases that need a deleted file; never delete a whole test file that has live cases)
- `src/lib/__tests__/pageReachability.test.ts`: drop the `'src/pages/PromoCodes.tsx': 'no route'` entry (line 83) and the two expects at lines 164-165; keep line 166 (`found.length < subjects.length`; if it then fails, stop and report, do not invent a page).
- `src/modules/organiser/p3/dash/__tests__/dashScreens.test.tsx`, `shareLinks.test.tsx`, `slice2Home.matrix.test.tsx`: they import `DashView`. Keep pure cases (buildDash, homeClockOf, yesterdayOf, compare, reads, share-link builders). Cut cases that render `<DashView>` and remove the import. If a file ends with no cases, delete it. List every cut case (file, case name, reason "renders DashView") in the PR body.

## Before opening the PR
- `git fetch origin main && git merge origin/main` if behind.
- Grep every basename of the 6 files across the whole repo (src tests app scripts .github docs *.json), tests included. Leftover hits in docs/comments are fine; anything in code, tests or a guard list must be fixed.
- `npx tsc -p tsconfig.app.json --noEmit`: 0 errors.
- Run the FULL unit suite, not only a subset: `npx vitest run` (if too slow, run `npm run test:unit`). All green. Say in the PR exactly what you ran.
- `node scripts/check-dancer-area-isolation.mjs` OK; `npm run check:mojibake` clean; `npm run lint` chain: same result as main.

## Done when
- The 6 files are gone, no importer remains, tsc 0 errors, full unit green, money-set.json and tests/automationMoney.test.ts unchanged.
- PR body from the template with real "Verified on real data" (shapes: n/a, deletion only) and "Phone QA" (not walked, no screen changed) blocks; list cut test cases; note `get_public_promo_codes` now has no caller (nothing dropped); note the pageReachability non-vacuity check lost its real-repo positive and the fixture tests still prove the detector; cite the owner's slice B click.
- Last commit subject ends `[worker-done dt_XXXX]` with the ticket id from your prompt.
