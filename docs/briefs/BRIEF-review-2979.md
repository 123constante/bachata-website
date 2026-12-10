# BRIEF: independent review of PR #2979 (Organiser S2.11, 4-step create turns early create on)

You are a read-only reviewer. You change no code. You write one review doc.

PR: 123constante/bachata-website #2979, branch `claude/organiser-s2-11-v2-create-early-on`, head d5ed9309488c24ced9a10c2c57e7d9ae20de2f01. Fetch it with `git fetch origin claude/organiser-s2-11-v2-create-early-on` and use `git rev-parse FETCH_HEAD` for the head sha. Compare against `origin/main`.
Spec: branch `brief/organiser-s2-11-v2-create-early-on`, file `docs/briefs/BRIEF-organiser-s2-11-v2-create-early-on.md`. Background: the earlier phone walk found that `CreateStepsV2.tsx` called `useCreateSave` without `earlyOn` or `resume`, so early create and early resume never ran on the 4-step create screen.

Deep tier: this wires a saves path. The switch `organiserDraftV2` stays OFF.

## Check
1. `bootDraft` in `CreateStepsV2.tsx` against `bootDraft` in `CreateFlow.tsx` (FormStep). Same rule for resume? Try: switch OFF (must behave exactly as main); switch ON with no stored draft; stored draft not created; stored draft created and the landed id matches and `readEarlyResume` returns a value; same but `readEarlyResume` returns null; landed id differs; stored draft with a flyer handoff. Is typed input ever lost?
2. Switch OFF: list every behaviour difference from main. There should be none.
3. Switch ON: step changes (step 2 to 3 to 4, back, reload at each step), hide and pagehide, Save after an early create, Try again card, double tap Save. Does early create fire from the 4-step screen once there is enough to create? Does the resume land on the right step with the typed text kept?
4. Tests: run `npx vitest run src/modules/organiser/p3/new`; run the new test file against main's `CreateStepsV2.tsx` and confirm the case tests fail; run 4 or more mutations of the new code and name those that survive.
5. Scope: 3 files, about 140 lines, no migration, no admin change. `npx tsc --noEmit -p .` and `npm run check:mojibake`. The worker says early-refused card is absent on the 4-step screen: confirm in `docs/INVENTORY-organiser-s2-11.md` and say whether the organiser could be left with a silent refusal while typing.
6. Say plainly whether anything but a phone walk stands in the way of turning the switch ON.

## Output
Branch `claude/review-2979-r1`, file `docs/review/2979-r1.md`. First line: `# Review PR #2979 r1, head <40-hex sha>`. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`, then `## Hard-tier: PASS` or `FAIL`. Then: Blocking, Fix before switch-on, Nits, Checks (numbered as above, with what you ran), Not reviewed. Plain words, no secrets. Push the branch, end your last commit subject with the done marker the dispatch gives you.
