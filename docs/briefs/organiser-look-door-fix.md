Branch: claude/organiser-look-door
Size: 4 files, ~120 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: fix PR #2700 review (Door invite, guest list, raffle new look, same branch, same PR)

Independent review of #2700 head 76ed54978 = FAIL (docs/review/2700-r1.md on branch claude/review-2700-r1). Push to the SAME branch `claude/organiser-look-door` (PR #2700). NEVER run `gh api`. Add one line per fix to `docs/design/organiser-look-door-INVENTORY.md`, keep the coverage count.

## What main lacks
- The V2 files are not on main yet (they live in PR #2700): `R4GuestListV2.tsx`, `R4DoorInviteV2.tsx`, `R4RaffleV2.tsx`, `r4DoorV2.matrix.test.tsx`. -- #2700

## Files
1. M1 `R4GuestListV2.tsx` + `R4NightV2.tsx`: R4GuestList is rendered INSIDE R4NightV2 (guestsOn). Add an `embedded` prop (R4NightV2 passes it; the standalone guest-list route does not). When embedded: NO 72px number and NO orange scanner button (the Night page already has them); show "N of M checked in" as a normal 16px line. Standalone keeps number and button. Test: render `R4Night` with flag ON on the tonight face and on the upcoming face; assert exactly one 72px number and exactly one orange 52px primary button on the whole page.
2. M2 `R4GuestList.tsx` (V2 branch only): the big number and the line use the server totals `q.data.inCount` / `q.data.totalCount` (door/data.ts) when both are not null, else `chipCounts(rows)`. Do NOT edit `r4GuestListModel.ts`. Test: truncated list (3 rows, totalCount 600, inCount 120) shows "120" and "600", never "1 of 3". Say in the PR body whether those counts are tickets or orders (read the RPC call in door/data.ts; one line).
3. Nit 1 `R4GuestListV2.tsx`: empty face "No tickets yet" gets a second line "Share the night to sell tickets." (V2 only).
4. Nit 3 `R4DoorInviteV2.tsx`: night picker back ABOVE the Copy button and link card (as the old screen), then re-run the existing tests.

## Do not touch
Everything else. No new reads. No model change. DoorScreen.tsx (scanner page: its own later brief, accepted by the planner), supabase/**, workflows, scripts/**, r4.css.

## Done when
`npx vitest run src/modules/organiser/p3/r4` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Final commit subject: `fix(organiser): Door look review fixes [worker-done <ticket>]`. Update the PR body (keep Verified on real data, honest Not verified).
