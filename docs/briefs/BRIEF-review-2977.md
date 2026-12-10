# BRIEF: deep independent review of PR #2977 (Organiser S2.9, hide gap and lost-create keys)

You are a read-only reviewer. You change no code. You write one review doc.

PR: 123constante/bachata-website #2977, branch `claude/organiser-s2-9-hide-gap-lost-create-keys`. Review the head commit of that branch. Fetch it with `git fetch origin claude/organiser-s2-9-hide-gap-lost-create-keys` and use `git rev-parse FETCH_HEAD` for the head sha. Compare against `origin/main`.
Spec: `brief/organiser-s2-9-hide-gap-lost-create-keys` file `docs/briefs/BRIEF-organiser-s2-9-hide-gap-and-lost-create-keys.md`. Review that raised the items: `origin/claude/review-2976-r1`, file `docs/review/2976-r1.md` (F1, F2).

Deep tier: this changes saves logic. The switch `organiserDraftV2` stays OFF, but the Save path in `useCreateSave.ts` is used by real organisers today.

## Check
1. F1: the 10 s hide gap starts only when a send really went. Look at `onHide`, `flush`, `lastSendAt`, `lastHideSendAt`. Try: hide with nothing to send then type then hide inside 10 s (must send); hide that sends then hide inside 10 s (must be held); a send already in flight; `pagehide` with `persisted` true and false; leaving the screen; Save; the 60 s timer. Can a real page close ever be skipped? Can the gap now fail to hold and cause a send storm?
2. F2: `createSentKeys` and the add to `earlyKeys` on the lost-create read-back path. Try: field emptied before Try again (must clear); create refused (no row, no keys must leak); two create attempts; keys from a create that never landed; the early-create path with the switch ON.
3. Switch OFF: list every behaviour difference from main. Typed input must never be lost on any error.
4. Tests: run `npx vitest run src/modules/organiser/p3/new`; run `serverDraft.gap.test.tsx` against main's `useCreateSave.ts` and confirm the case tests fail; run 5 or more mutations of the new code and name those that survive.
5. Scope: 3 files, about 154 lines, no migration, no admin change. `npx tsc --noEmit -p .` and `npm run check:mojibake`.
6. Also name any hole still left in the draft sync that you can show with a test, with the switch ON. The owner wants to turn the switch ON after this PR and a phone walk.

## Output
Branch `claude/review-2977-r1`, file `docs/review/2977-r1.md`. First line: `# Review PR #2977 r1, head <40-hex sha>`. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`, then `## Hard-tier: PASS` or `FAIL`. Then: Blocking, Fix before switch-on, Nits, Checks (numbered as above, with what you ran), Not reviewed. Plain words, no secrets. Push the branch, end your last commit subject with the done marker the dispatch gives you.
