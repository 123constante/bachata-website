# BRIEF bloat job 1, D3: send organiser links straight to the organiser area home

Size: 5 files, 60 lines (plus test edits under 60 lines).
Branch: `claude/bloat-job1-d3-linkswap` (NEW, from current `origin/main`). One PR. No force-push. No database, no money, no migration.

Never run `gh api`. Read this brief with:
`git fetch origin brief/bloat-job1-d3 && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-d3-linkswap.md`.

## Why
`/account/o` is now only a redirect (D1, merged). Five links still point at it and so take an extra hop. `ORGANISER_AREA_HOME_PATH` (src/lib/accountRouting.ts:48) is `/account/p3` when the P3 flags are on, else `/account/o`: the same place the redirect sends people. Point the links at it directly. No visible change with P3 flags off. With them on, the link goes straight to the P3 home.

## Do
Swap the link target to `ORGANISER_AREA_HOME_PATH` (import from `@/lib/accountRouting`, drop the now-unused `ORGANISER_HOME_PATH` import) in exactly these files:
1. `src/components/account/profiles/ProfileSwitcher.tsx` (line ~151)
2. `src/components/account/profiles/ProfileSwitcherR4.tsx` (line ~153)
3. `src/components/account/profiles/SwitchSheetV2.tsx` (line ~202, both the `to=` and the `pick(...)` argument)
4. `src/modules/dancer-app/screens/options/NoProfileWayOut.tsx` (line 31)
5. `src/modules/dancer-app/screens/options/optionsModel.ts`: `ORGANISER_AREA_PATH = '/account/o'` literal (line 42) becomes the same value as `ORGANISER_AREA_HOME_PATH`. Check what this file already imports: if importing accountRouting here would pull a heavy module into the first-load graph, STOP and note it in the handover instead (bundle budget). `src/lib/__tests__/p3Landing.matrix.test.ts:221-222` pins `ORGANISER_AREA_PATH` to the R1 path: update that test to match the new rule (equal to `ORGANISER_AREA_HOME_PATH`) and keep it biting.

Do NOT touch any other file that names `ORGANISER_HOME_PATH` (DancerHome, claim-link, self-signup, TicketsScreen, profileSheet, Account.tsx, accountRouting.ts): they are out of scope.
Fix every existing test that asserted the old `/account/o` href for these five links; do not delete tests. Add one small test: with the flag-off env the five hrefs equal `/account/o`.

## Done when
- `npx tsc -p tsconfig.app.json --noEmit`: 0 errors in touched files; `npx vitest run src/components/account src/modules/dancer-app src/lib/__tests__` green.
- `npm run check:mojibake` clean; bundle budget check (`npm run build` then the budget script named in docs/ci-guard-notes.md) not worse.
- PR body from the template with real "Verified on real data" and "Phone QA" blocks (Phone QA: flags off, links render and go to /account/o; not walked on a phone = say so).
- Handover `docs/briefs/HANDOVER-bloat-job1-d3-linkswap.md`. Last commit subject ends `[worker-done dt_XXXX]` with the ticket id from your prompt.
