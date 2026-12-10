# BRIEF: deep independent review of PR #2978 (Organiser S2.10, early create lost keys G1, hide gap N1 N2)

You are a read-only reviewer. You change no code. You write one review doc.

PR: 123constante/bachata-website #2978, branch `claude/organiser-s2-10-early-create-lost-keys`. Review the head commit of that branch. Fetch it with `git fetch origin claude/organiser-s2-10-early-create-lost-keys` and use `git rev-parse FETCH_HEAD` for the head sha. Compare against `origin/main`.
Spec: `brief/organiser-s2-10-early-create-lost-keys` file `docs/briefs/BRIEF-organiser-s2-10-early-create-lost-keys.md`. Review that raised the items: `origin/claude/review-2977-r1`, file `docs/review/2977-r1.md` (G1, N1, N2; read G1 first, it has two throwaway tests P1 and P2 you can rebuild).

Deep tier: this changes saves logic. The switch `organiserDraftV2` stays OFF, but the Save path in `useCreateSave.ts` is used by real organisers today.

## Check
1. G1: `earlyCreate` adds its payload keys to `createSentKeys` before the send, and its lost-reply branch keeps the union of `earlyKeys` and `createSentKeys`. Try: P1 (field filled, early create lands, reply lost, read-back fails, field emptied, Save, Try again must send it emptied); P2 (same, then change the name, Save); early create answered normally (no key leak); early create refused with no row; several early creates; a field never typed (must not be sent as null by mistake); the city (never null); Venue removed. Name any key that is cleared when it should not be.
2. N1 and N2: the hide gap. A hide during a send already going starts the gap only if a send it queued really went. A hide inside the gap while the gap's own flush still runs is queued. Try: hide, send in flight, hide; slow flush that sends nothing then second hide with new typing; five hides in 10 s send once; `pagehide` with `persisted` true and false; leaving; Save; the timer. Can a real page close be skipped? Can there be a send storm? Is a queued hide ever lost or sent twice?
3. Switch OFF: list every behaviour difference from main. Typed input must never be lost on any error.
4. Tests: run `npx vitest run src/modules/organiser/p3/new`; run the new tests against main's `useCreateSave.ts` and confirm the case tests fail; run 5 or more mutations of the new code and name those that survive.
5. Scope: 3 files, about 128 lines, no migration, no admin change. `npx tsc --noEmit -p .` and `npm run check:mojibake`.
6. Name any hole still left in the draft sync that you can show with a test, with the switch ON. The owner wants to turn the switch ON after this PR and a phone walk, so say plainly whether anything but the phone walk stands in the way.

## Output
Branch `claude/review-2978-r1`, file `docs/review/2978-r1.md`. First line: `# Review PR #2978 r1, head <40-hex sha>`. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`, then `## Hard-tier: PASS` or `FAIL`. Then: Blocking, Fix before switch-on, Nits, Checks (numbered as above, with what you ran), Not reviewed. Plain words, no secrets. Push the branch, end your last commit subject with the done marker the dispatch gives you.
