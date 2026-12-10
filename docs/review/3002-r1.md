# Review PR #3002 r1, head fdc5501efd4efab9c19cb61646a672aa45155d8b

PR #3002 (S1-W3 profile gaps stop blocking go-live with the switch ON, Settings rename copy, No page yet flash).
Reviewed head fdc5501efd4efab9c19cb61646a672aa45155d8b (same as the brief's head; `git rev-parse origin/claude/organiser-s1-w3-profile-gaps` confirmed). Reviewer: sonnet. Read-only on code.

## Verdict: PASS WITH NITS
## Hard-tier: PASS

## Item by item
1. PASS. `GoLiveCheck.newRules?` added (goLiveCheck.ts:36-40). `fetchGoLiveCheck` runs `series_go_live_check_v1` and `organiser_new_rules_on_v1` in `Promise.all`; `readNewRules` returns undefined on error, non-boolean or throw, and the field is then left off (`newRules === undefined ? check : {...check, newRules}`). `parseGoLiveCheck` is untouched. The check RPC error still throws as before.
2. PASS. One helper `profileCounts = applies && newRules !== true` (goLiveKeys.ts:~99-107), used by `showsProfileRow`, `goLiveReasons`, and `goLiveGaps` (goLiveModel.ts:112). `goLiveLeft` and `lifecycleModel.goLiveList` follow through `showsProfileRow`. Mutation proof: I changed the helper to `c.profileRuleApplies` only; 12 tests failed (shared/ + createSave.newRules). With newRules false/undefined the helper equals main's `profileRuleApplies`, and the whole existing organiser suite is green on the branch.
3. PASS. `useCreateSave` stops via `profileQuestionsLeft`, which calls `fetchGoLiveCheck` then `showsProfileRow`: ON + profile gaps = no stop, sends 'live'; OFF = stops as before; switch read fails = undefined = today; check read fails = false = go on (server decides), as before. Nothing typed is lost (the stop path keeps the draft; unchanged). No stuck path found.
4. PASS. `withCheckSwitch(refusal, check)` is applied on all four refusal consumers (StatusSheet, LifecycleActions, GoLiveFlow, plus the model paths). The refusal takes `newRules` from the cached `['series-go-live-check', id]` check, the same react-query key, so no new key. A not-ready event under ON still lists its event gaps (test "ON, one event gap + profile gaps: the event gap only"); "nothing named but profile gaps" keeps GO_LIVE_NOT_READY (tested).
5. PASS. SettingsSheet uses `PAGE_COPY['name-page'].reason`, `NAME_TOO_LONG`, `NAME_UNCHANGED`, `renameFailureOf` and `RENAME_FAILURE_COPY`; one copy of each message. The typed name is kept (tests). Double tap: `save` returns early on `busy` (state based), tests assert one send.
6. PASS. `status.isSuccess && !status.isFetching && !rs`. The status query has `retry:false` and `enabled:!!orgId`, so isFetching always settles; error still falls to "That didn't load" via the existing branch; no refetch loop found. The admin / `?o=` path is gated by `needsPage && orgId` as before. Test "cached answer without the page while the refetch runs -> loading" fails on main, passes here.
7. PASS. No Vite flag, no GoLiveBar or Status sheet button edits, no change under src/types or vite.config.ts. The diff beyond the brief's files is the two older twins (LifecycleActions, GoLiveFlow) taking the same `withCheckSwitch` merge; this is justified (fix the cause once).
8. PASS. The 4 new/changed test files run on main code: 36 failed, 472 passed. On the branch: `npx vitest run src/modules/organiser` = 525 files, 18549 passed, 4 skipped.
9. PASS. No raw Unicode punctuation seen in the diff (`’` escapes); copy is plain; disabled controls keep their reasons (`why` shown).

## Findings
- NIT, goLiveCheck.ts `fetchGoLiveCheck`: the switch is read once per check fetch and cached with the check. If the switch flips ON while a check is cached, the UI shows profile gaps until the next refetch; the server still decides at go-live, and a refusal then takes the stale `newRules`. Repro: load the Status sheet with OFF, flip the switch, tap Go live on a ready event. Harmless (the server wins); a shared `['organiser-new-rules']` query would also dedupe the N extra reads on Home. Builder already noted this.
- NIT, goLiveCheck.ts `withCheckSwitch`: a refusal that arrives before the check has loaded uses today's rule (profile gaps counted). Rare; safe default.
- NIT, OnboardingFlow.tsx:242: a focus refetch on a settled "No page yet" briefly shows loading (builder noted, per brief).
- NIT, SettingsSheet.tsx save: the double-tap guard is `busy` state, not a ref; two taps in the same frame could in theory both pass. Pre-existing pattern.
- NIT, process: the handover sits at docs/briefs/HANDOVER-organiser-s1-w3-profile-gaps.md, not docs/handovers/; it says the PR was not opened by the worker. I could not confirm PR #3002's body or CI (no gh api).

## Not verified
- Switch-ON walk on real data (prod switch is OFF; owner's ON window).
- 390x844 browser walk and the Vercel preview (organiser screens are behind sign-in).
- `npm run pre-ship` and the full CI job list; PR checks and the PR body labels were not seen.
- `npx tsc --noEmit` and `check:mojibake` not run by me (the builder reports both clean).
- No prod SELECT shape survey of my own; I relied on the builder's survey.
