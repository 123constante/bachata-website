# Handover: festival headliners organiser screen, review fix 1 (PR #2916)

Brief: `docs/briefs/headliners-web-organiser-fix1.md` (branch `brief/headliners-web-organiser`).
Review: `docs/review/2916-r1.md` (branch `claude/review-2916-r1`).
Branch: `claude/headliners-web-organiser`. Code commit `65783ab`. Ticket dt_1fd2556d2680.

## INVENTORY (states of `src/modules/organiser/p3/screens/HeadlinersScreen.tsx`, after the fix)

| State | Where | Notes / GAP |
|---|---|---|
| Loading (first open AND every reopen) | `HeadlinersScreen.tsx:84` | `fresh` = read after this mount (`:57-58`); a cached list is never shown as editable. Fixed (was cached, review #2). |
| Load failed | `HeadlinersScreen.tsx:84-94` | Retry button; also shown when the reopen read fails over cached data. |
| Empty | `HeadlinersScreen.tsx:139-143` | Says what dancers see meanwhile. |
| Dirty | `HeadlinersScreen.tsx:72-79`, sheet `:199-207` | `useLeave` (router blocker + Back-link ask + tab close), same as Details/Prices. Fixed (review #1). |
| Saving | `HeadlinersScreen.tsx:110-127`, button `:192` | Ref holds double tap; edits disabled; save refuses unless `fresh`. |
| Save refused (ended / cap / other) | `headlinerSaveError` `:34-40`, line `:182-187` | Picks kept, Try again. |
| Onboarding refusal | `HeadlinersScreen.tsx:122` | `useGatedCopy`: gate sheet opens, no error line (as every P3 save). GAP: `keptDraft` has no headliners shape, so the gate's Continue asks "Leave without saving?" and says the picks are lost (the review's "say plainly" option). |
| Ended | `HeadlinersScreen.tsx:137`, controls hidden `:155,168,190` | Read-only. |

Coverage: 8 states, 8 handled, 1 GAP (picks not kept across the trip to the checklist; said plainly instead).

## Done
1. HIGH leave guard: `useLeave(dirty, setAsk)` + "Leave without saving?" sheet; Back link, browser Back (router POP), tab taps ask.
2. HIGH stale list: `staleTime: 0, refetchOnMount: 'always'`, and rows count only if read after mount; save refuses otherwise.
3. MEDIUM onboarding refusal: routed through `useGatedCopy`.
4. `key={ws.series.id}` on `<Headliners>`.
Tests: the `GuardedBack` mock is removed (real guard on real routes). 4 new tests (fix 1 x2, fix 2, fix 3); fix 1-3 tests ran red on the unfixed code (3 failed / 16 passed), green after.
Nits left alone as briefed (performer disabled; hidden/archived pick warning).

## Checks
- `npx vitest run src/modules/organiser/p3/screens/__tests__/`: 39 files, 1919 passed, 2 skipped.
- tsc run on 65783ab (`tsc -p tsconfig.app.json --noEmit`): 0 errors in branch files; 57 total (baseline 106).
- `npm run check:mojibake`: clean.
- Prod read-only: `event_series_festival_artist_p5` = 1 row (teacher, headliner, 1 series); review counted 17 festivals.
- Walk at 390x844: local Vite harness, real screen + real `createMemoryRouter` data router, data layer stubbed with prod-shaped rows (null name, performer, non-headliner), save stubbed to an onboarding refusal. Back link, tab link and router POP each opened the sheet; Keep editing kept the picks; gate opened with no "connection" copy; Leave went; reopening showed Loading and read again. No horizontal scroll (scrollWidth 390).

## Not verified
- PR #2916 body not edited: `gh pr edit` / `gh api` not usable from this worker (owner rule forbids `gh api`). Body below for the owner or orchestrator to paste; both checkers exit 0 on it.
- Signed-in walk on the Vercel preview (organiser login), a real save, the real GateHost sheet look. Lint chain, `pre-ship`, perf budget not run.

## PR body to paste

## Verified on real data
- Shapes surveyed: prod read-only, event_series_festival_artist_p5 has 1 row (teacher, headliner, 1 series); review r1 counted 17 festivals; fixtures cover null names, performer rows, non-headliner rows, 6-cap, ended.
- Checks run: vitest p3 screens 1919 passed; new fix 1-3 tests red on unfixed code then green; tsc on 65783ab 0 errors in branch files; check:mojibake clean.
- NOT verified: signed-in preview walk, a real save, lint chain, pre-ship, perf budget.
## Phone QA
- Sizes checked: 390x844 (local harness, real screen and data router, stubbed data layer).
- Walked: unsaved pick then Back link, tab link and browser Back each ask; Keep editing keeps picks; onboarding refusal opens the gate with no connection line; reopen reloads before edits.
- Not verified: signed-in Vercel preview, real GateHost sheet.
