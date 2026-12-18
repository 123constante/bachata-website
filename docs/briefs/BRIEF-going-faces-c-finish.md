# BRIEF: who's going faces C, finish (continue PR 3493)

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/going-faces-c-ui (ALREADY EXISTS with PR 3493; check it out, do not create a new branch or PR)
Lane: careful, Opus. Continuation of the PARTIAL worker; read docs/handover/going-faces-c-ui.md on the branch first.
Design: none new; frozen spec at docs/design/who-going-spec/ on branch brief/going-faces-c.
Size: 4 files, 250 lines

## Files
tests/e2e/ (new 390x844 + 360x640 going-faces check)
src/integrations/supabase/types.ts
src/modules/going/GoingSheet.tsx
docs/handover/going-faces-c-ui.md

## What main lacks
- changes: e2e check and generated types for the new function -- grep: get_nights_going_people_v1

## What to do
1. Regenerate or hand-add the Supabase types for get_nights_going_people_v1(p_occurrence_ids uuid[], p_limit int) in src/integrations/supabase/types.ts; drop the rpcLoose cast in goingRpc.ts only if tsc stays at 0 errors in touched files.
2. Add the 390x844 and 360x640 e2e/visual check the first brief asked for (tile, long names truncate, sheet scroll, gate); it must fail on old main code. If /event SSR cannot be reached from the sandbox, write it against the repo's existing e2e harness and say so under Not verified; do not skip silently.
3. Gate buttons: OWNER DECISION (spec): keep the labels "Google" and "WhatsApp" exactly as in the spec JSON; both open the existing /auth sign-up flow, returning to the same night. Do not change labels.
4. Update the PR body (## Verified on real data and ## Phone QA with the exact label lines; run both check scripts) and the handover. Change nothing else in the screens.

## What can go wrong: one test each
1. e2e fails on main, passes on the branch, at both viewports.
2. tsc: 0 errors in touched files.
3. Gate buttons both reach /auth with a return to the same night (existing test stays green).

## Done when
`npx tsc --noEmit`, touched tests and `node scripts/check-knip.mjs` pass. Push once; last commit subject ends with the worker-done tag. Stop after the push and report.

PR BATCHING: one branch, one push. If the website pre-push gate fails on tests that are red on main, report the exact names; do not bypass.
