# BRIEF: deep independent review of PR #2976 (Organiser S2.8, last draft sync holes)

You are a read-only reviewer. You change no code. You write one review doc.

PR: 123constante/bachata-website #2976, branch `claude/organiser-s2-8-draft-sync-last-holes`. Review the head commit of that branch. Fetch it with `git fetch origin claude/organiser-s2-8-draft-sync-last-holes` and use `git rev-parse FETCH_HEAD` for the head sha. Compare against `origin/main`.
Specs: `brief/organiser-s2-8-draft-sync-last-holes` file `docs/briefs/BRIEF-organiser-s2-8-draft-sync-last-holes.md` and `brief/organiser-s2-8b-finish-last-holes` file `docs/briefs/BRIEF-organiser-s2-8b-finish-last-holes.md`. Review that raised the items: `origin/claude/review-2975-r1`, file `docs/review/2975-r1.md` (B1, B2, N1, N3).

Deep tier: this changes saves logic. The switch `organiserDraftV2` stays OFF, but the Save path in `useCreateSave.ts` is used by real organisers today.

## Check
1. B1: Save's own create step, catch. When the create got no answer and the row is found on read-back: `earlyLanded` true, `fieldsSent` null, `create` kept in `left`, Try again writes the fields. Look for any other path where `fieldsSent` or `earlyLanded` stays wrong.
2. B2: the 10 s gap counts from `lastHideSendAt` only. Check repeated hides, `pagehide` with `persisted` true and false, leaving the screen, Save, and the 60 s timer. Can a real page close ever be skipped?
3. N1: a failed Venue city lookup is not cached. Save with Go live and a Venue city that did not resolve stops before `live` with the existing partial card. Check the wording is existing (no new text). Check a Venue with no city name at all, a Venue change, and the switch OFF path: does any event that saves today now fail or lose its city?
4. N3: the lost-reply branch of `syncFields` adds keys to `earlyKeys` before `rememberEarly()`. Try to break it.
5. Switch OFF: list every behaviour difference from main.
6. Tests: run `npx vitest run src/modules/organiser/p3/new`; run `serverDraft.last.test.tsx` against main's `useCreateSave.ts` and confirm the claim that 7 fail; run 5 or more mutations of the new code and name those that survive. Typed input must never be lost on any error.
7. Scope: 5 files, about 249 lines, no migration, no admin change. `npx tsc --noEmit -p .` (24 errors on main, 0 in touched files) and `npm run check:mojibake`.

## Output
Branch `claude/review-2976-r1`, file `docs/review/2976-r1.md`. First line: `# Review PR #2976 r1, head <40-hex sha>`. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`, then `## Hard-tier: PASS` or `FAIL`. Then: Blocking, Fix before switch-on, Nits, Checks (numbered as above, with what you ran), Not reviewed. Plain words, no secrets. Push the branch, end your last commit subject with the done marker the dispatch gives you.
