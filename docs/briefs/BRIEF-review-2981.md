# BRIEF: independent review of PR #2981 (Organiser S2.12, 4-step create fixes F1 to F4)

You are a read-only reviewer. You change no code. You write one review doc.

PR: 123constante/bachata-website #2981, branch `claude/organiser-s2-12-v2-create-steps-fixes`, head 83bb4e0f6dc33b05ed869e21efa1c504480b8c24. Fetch it with `git fetch origin claude/organiser-s2-12-v2-create-steps-fixes` and use `git rev-parse FETCH_HEAD` for the head sha. Compare against `origin/main`.
Spec: branch `brief/organiser-s2-12-v2-create-steps-fixes`, file `docs/briefs/BRIEF-organiser-s2-12-v2-create-steps-fixes.md`. It fixes findings F1 to F4 of the earlier review: branch `claude/review-2979-r1`, file `docs/review/2979-r1.md`. Read that review first, including its probes.

Deep tier: this changes a saves path (`useCreateSave.ts`). The switch `organiserDraftV2` stays OFF.

## Check
1. F1: Back (top-bar link and phone back) keeps `sid`. Try: type name and date at step 2, Next, Back, reload: name kept, exactly one create. Also Back from step 4 and from step 3 with the switch ON.
2. F2: `landed()` in `useCreateSave.ts` sets `sid` on the link as it is when the reply arrives. Try: Next tapped during the early create (server delay), Back during it, a second field change during it, the organiser leaving the screen during it. Can it now write a link for a screen the organiser has left, or overwrite a newer query value? Does the old FormStep still behave the same, since it shares this hook?
3. F3: the early-refused card, no-signal banner and Try again on the 4-step screen. Compare the words and test ids with FormStep. Does the card show in the right states only (refused, offline, none at step 4 when Save has taken over)? Does Try again clear it? Typed input kept on every error?
4. F4: tests. Run `npx vitest run src/modules/organiser/p3/new`. Run the new test file against main's two source files and confirm which cases fail. Run 5 or more mutations of the new code and name those that survive.
5. Switch OFF: list every behaviour difference from main. There should be none, including FormStep through the hook change.
6. Scope: 4 files, about 244 lines, no migration, no admin change. `npx tsc --noEmit -p .` and `npm run check:mojibake`. The review-2979 nits N1 to N4 and the Forward-from-step-2 case are out of scope; say if any is made worse.
7. Say plainly whether anything but a phone walk stands in the way of turning the switch ON.

## Output
Branch `claude/review-2981-r1`, file `docs/review/2981-r1.md`. First line: `# Review PR #2981 r1, head <40-hex sha>`. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`, then `## Hard-tier: PASS` or `FAIL`. Then: Blocking, Fix before switch-on, Nits, Checks (numbered as above, with what you ran), Not reviewed. Plain words, no secrets. Push the branch, end your last commit subject with the done marker the dispatch gives you.
