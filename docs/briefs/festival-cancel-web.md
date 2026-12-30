Brief-version: 2
Branch: claude/festival-cancel-web
Lane: careful
Size: 8 files, 300 lines

## Goal
Finish "Cancel festival" (owner approved the drawing and said "build this"). The branch already holds the approved screens (FestivalAdminPage, FestivalPage, useFestivalSales, the /festivals card label) and prototype/festival-history. Do NOT redraw, restyle or rewrite those screens; small fixes only. What is left is the word "Cancelled" for a cancelled festival on the home list and in search.

## What main lacks
- A cancelled festival is not marked in the search suggestions mini grid or search results -- grep: festivalCancelledLabel

## Files
src/lib/searchRpc.ts
src/components/search/DiscoveryPanel.tsx
src/modules/home-map/useMapList.ts

## Contract (server part, built separately in the admin repo)
`get_public_festivals_list_v2()` gains a boolean column `is_cancelled`. The branch already maps it to `cancelled` in src/lib/festivalsList.ts. Until the server part is live the column is absent and everything must look as today.

## What to build
1. Search: festival rows built from the festivals list (src/lib/searchRpc.ts) and the upcoming festivals mini grid (src/components/search/DiscoveryPanel.tsx) show "Cancelled" for a cancelled festival, in the same style search and lists already use for cancelled events. Festival rows that come from the server search: check whether they can be cancelled and mark them the same way, or say why not. Mark the code with `festivalCancelledLabel`.
2. Home list: check whether a cancelled festival already shows as cancelled there (src/modules/home-map). If it does, change nothing and say so with the line that does it. If not, add the same word.
3. Read the branch diff against origin/main and check the already built cancel / bring back code is wired to real data (not prototype fakes); fix only real bugs, and name each in the PR body.
4. If main moved, merge origin/main into the branch.

Do NOT touch: checkout, payment, raffle, .env*, workflows, pass prices (owner 2026-12-30: no pass prices or early-bird box on any festival page).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public lists show the word; the admin cancel screen stays closed to signed-out and non-admin
- No signal: a failed cancel or bring back keeps the chosen reason and shows a message with Try again
- Reload or Back: a cancelled festival stays cancelled after reload; Back from See buyers returns with the sheet closed
- Second save: a second tap or a second admin causes one cancel only
- Account type: admin only for cancel and bring back; an organiser's view of their festival is unchanged
- Off or not loaded: without is_cancelled no label; ticket sales not loaded shows no count and cancel still works

## Tests (each fails if its behaviour breaks)
Label shows only for cancelled; cancel sends one occurrence.cancel with the reason; bring back sends one uncancel; organiser does not see the buttons; no button on draft, ended or archived festivals (archived also has no Bring it back).

## Done when
typecheck and unit tests green; 390x844 look at the changed rows, nothing spills sideways at 320; the PR body lists checks run, what was NOT verified, minutes and redos. Never merge or approve. Stop after opening the PR and report; last commit subject ends with the [worker-done ...] marker.
