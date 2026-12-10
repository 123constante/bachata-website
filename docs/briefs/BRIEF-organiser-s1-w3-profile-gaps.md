# BRIEF S1-W3 (Website): with the switch ON, profile gaps stop blocking event go-live on every screen; Settings rename copy; "No page yet" flash

Brief-version: 1
Size: 5 files, 400 lines (tests may be extra files; keep the diff under 400 non-test lines).
Branch: claude/organiser-s1-w3-profile-gaps (new, from main). Brief branch: brief/organiser-s1-w3-profile-gaps. Model: opus. Kind: logic + copy (saves: deep review). PR 3 of 3 (W1 = #3000, W2 = #3001, both merged).
READ THE BRIEF WITH `git fetch origin brief/organiser-s1-w3-profile-gaps && git show FETCH_HEAD:docs/briefs/BRIEF-organiser-s1-w3-profile-gaps.md`. NEVER run `gh api`.
Check first: `git log origin/main --oneline -8` must show W2 (`S1-W2 ... #3001`), else STOP.

## Why
Server switch `organiser_new_rules` (RPC `organiser_new_rules_on_v1`, boolean) is OFF today and will be flipped ON. With ON the server's go-live check says `ready = true` with profile gaps still listed (`profile_rule_applies` stays true under both switch states; prod function `_series_go_live_check_p5`: ready = event_missing empty AND (new_rules OR profile empty)). Website screens that still treat profile gaps as blocking, reachable in P3:
1. Create flow: `src/modules/organiser/p3/new/useCreateSave.ts:395-399` `if (step.key === 'live' && (await profileQuestionsLeft(seriesId)))` stops before 'live', shows "A few details first", leaves a draft the server would have taken live. `profileQuestionsLeft` (`home/onboarding/golive/profileLeft.ts:10`) = `showsProfileRow(check)`.
2. Status sheet reason: `goLiveReasonText` (`shared/goLiveKeys.ts:163`) lists profile to-dos beside event gaps on a not-ready draft (`goLiveReasons` :147-151 adds them whenever `profileRuleApplies`). Reached by `p3/data/eventPage.ts:265` and `p3/screens/StatusSheet.tsx:33`.
3. Same cause on the older twins (dead in prod, routes redirect to P3; fix comes free): `showsProfileRow` goLiveKeys.ts:100 feeds `goLiveLeft` :103, `events/lifecycleModel.ts:72`, `goLiveModel.ts:110-127`.
GoLiveBar and the Status sheet's Put it live button already follow `ready`: do not touch them.

## Change (decided; owner clicks 2026-12-10: create-flow stop FIXED here, F1/F2 done)
1. Carry the switch on the check. `GoLiveCheck` (shared/goLiveCheck.ts:30) gets `newRules?: boolean`. `fetchGoLiveCheck` (:103) asks `rpc('organiser_new_rules_on_v1')` in parallel with the check; boolean answer -> `newRules`; an error or non-boolean answer -> leave `newRules` undefined = TODAY's behaviour (profile gaps still shown; the server still decides at the last step). `parseGoLiveCheck` stays pure and unchanged in output for existing callers.
2. One helper in goLiveKeys.ts: `profileCounts = (c) => c.profileRuleApplies && c.newRules !== true`. Use it in `showsProfileRow` (:100), `goLiveReasons` (:149) and `goLiveGaps` (goLiveModel.ts:112, replace `!check.profileRuleApplies` by the helper). Nothing else changes: with `newRules` false/undefined every output equals main (a test proves it over the whole existing matrix).
3. Refusal path. `goLiveRefusal` (goLiveCheck.ts:~130) parses synchronously, so it cannot know the switch. Look at how StatusSheet.tsx:33 and eventPage.ts:265 obtain their check. If a cached or fetched `fetchGoLiveCheck` result is available there, use its `newRules`; if the refusal is the only source, merge `newRules` from the same switch read (use one shared react-query key, e.g. `['organiser-new-rules']`, staleTime 60s, so it is asked once). If neither is feasible in the size budget: STOP and say so in the PR body; do not guess.
4. Settings rename copy (review N2 of #3001). `SettingsSheet.tsx:31-49` maps rename errors with `selfServeErrorCopy` and says "Keep the name under 80 characters". Move it to `renameFailureOf` / `NAME_TOO_LONG` in `p3/onboarding/pageModel.ts` (the same copy as the Page name step). One copy of each message; the typed name is kept as today.
5. "No page yet" flash (review N1 of #3001). OnboardingFlow.tsx ~:242 condition `status.isSuccess && !rs`: also require `!status.isFetching` so a stale cached answer does not flash "No page yet" while the refetch runs. Loading stays while fetching.

## Exact look
Copy only: no new CSS. The create flow keeps its existing screens; the only visible change is that the "A few details first" card no longer appears when the switch is ON and the event is ready, and the Status sheet reason names event gaps only. Mockup for the Status sheet reasons: C:/Users/ecual/.claude/plans/organiser-s1-switch-mockups/organiser-s1-switch.html (screen "Status sheet reasons (ON)"). Reason text format stays: "Not ready to go live yet. A. B. C. And N more." with event gaps only; when the check is not ready and names nothing, keep `GO_LIVE_NOT_READY`.

## Do NOT
- Add a Vite flag. Change anything when `newRules` is false or undefined. Touch GoLiveBar or the Status sheet button logic. Edit `src/types/supabase.ts` by hand. Touch W1/W2 code except the one condition in item 5.
- Change what OFF shows. Guess the switch: an unreadable answer = undefined = today.

## Tests (table-driven, vitest)
- showsProfileRow / goLiveLeft / goLiveReasons / goLiveGaps / lifecycleModel profile row: newRules true | false | undefined x profileRuleApplies x gaps x ready. false/undefined equal main for every existing case.
- profileQuestionsLeft: ON + ready + gaps = false (create flow goes on to 'live'); OFF + gaps = true; switch read fails = today; check read fails = false (as today).
- useCreateSave: ON, one profile gap, go live -> the 'live' command is sent, no `details` state. OFF -> stops as before.
- goLiveReasonText: ON, one event gap + profile gaps -> event gap only. ON, none named -> GO_LIVE_NOT_READY. OFF unchanged.
- Settings rename: taken / too long (81) / permission / offline: same words as the Page name step; typed name kept.
- OnboardingFlow: cached status without the page + refetching -> loading, not "No page yet"; settled without the page -> "No page yet".
- Existing matrices stay green (goLiveKeys, goLiveCheck, lifecycleModel, goLiveModel, pageName, switchList).

## PR body
Use ~/.claude/docs/pr-body-template.md. "Verified on real data": switch is OFF in prod; the flag-ON walk is done later on the Dell (owner approved ON window). List each file:line changed.
