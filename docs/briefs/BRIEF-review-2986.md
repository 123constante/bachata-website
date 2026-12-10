# BRIEF: independent review of PR #2986 (Organiser S2.13, close flush plus R1 and R2)

You are a read-only reviewer. You change no code. You write one review doc.

PR: 123constante/bachata-website #2986, branch `claude/organiser-s2-13-v2-close-flush-and-sid`, head e6c6860fc94d3e85a6f3c7f4be64551f50777435. Fetch it with `git fetch origin claude/organiser-s2-13-v2-close-flush-and-sid` and use `git rev-parse FETCH_HEAD` for the head sha. Compare against `origin/main`.
Spec: branch `brief/organiser-s2-13`, file `docs/briefs/BRIEF-organiser-s2-13-v2-close-flush-and-sid.md`. The builder's inventory and proof of cause are in `docs/INVENTORY-organiser-s2-13.md` on the PR branch. Context: review of the previous PR is on branch `claude/review-2981-r1`, file `docs/review/2981-r1.md` (findings R1 and R2).

Deep tier: this changes a saves path and an auth path (a direct `fetch` with the user's token, `keepalive`). Switch `organiserDraftV2` stays OFF.

## Check
1. Problem 1, the close flush. Is the builder's cause real (supabase-js awaits the session before fetching; plain fetch has no keepalive)? Read `node_modules/@supabase/supabase-js` to confirm. Is the new `runSeriesCommandKeepalive` in `src/modules/organiser/shared/selfServeApi.ts` the same RPC as the normal send: same URL path, headers (apikey, authorization), body shape, and error shape? Any chance it sends the wrong user's token, a stale token, an expired token (60 s rule), or leaks the token anywhere (logs, errors, URL)? Is the token held safely (`onAuthStateChange`, cleared on sign-out)? Does a keepalive body over 64 KB matter here (the keepalive limit)? What happens when the keepalive reply is lost: does the hook mark the text as sent when it may not have been, so a later normal send skips it? Check the "version unknown / stale" fallback and the missing-city fallback. Can a keepalive send and a normal send both run and write twice or out of order (one write wins rule)?
2. The pagehide and hidden-tab paths: one send, no loop, S2.6 to S2.10 rules (one write at a time, at most one timed sync a minute, hide gap, Save waits for a sync) still hold. Switch OFF: nothing is sent on pagehide.
3. R1: `KindTilesStep.pick()` keeps the held draft and `sid` only for the same kind, the same draft, the switch ON. A different kind still starts blank. Try: step 2 with name, Back to step 1, tap same kind, reload: name kept, one create. Edge: the stored draft belongs to another organiser or an archived or deleted draft.
4. R2: the new effect in `CreateStepsV2.tsx` puts the held `sid` back by replace, never push. Can it loop, fight the user's own Back (trap them on a page), or overwrite a link on purpose without `sid` (a different kind, Cancel, Leave without saving, a deleted draft)? Try with a real browser history.
5. Tests. Run `npx vitest run src/modules/organiser/p3/new`. Run the new test file against main's source files and confirm which cases fail. Run 6 or more mutations of the new code (token expiry rule, same-kind rule, replace vs push, keepalive flag, switch guard, city rule) and name those that survive.
6. Switch OFF: list every behaviour difference from main. There should be none.
7. Scope: 6 files, about 340 lines, no migration, no admin change. `npx tsc --noEmit -p .` and `npm run check:mojibake`. Nits of earlier reviews are out of scope; say if any is made worse.
8. Say plainly whether anything but a phone walk (the Dell scenario 4 re-run: close 1.2 s after typing, hidden then close, full page load away) stands in the way of turning the switch ON.

## Output
Branch `claude/review-2986-r1`, file `docs/review/2986-r1.md`. First line: `# Review PR #2986 r1, head <40-hex sha>`. Then `## Verdict: PASS` or `PASS WITH NITS` or `BLOCK`, then `## Hard-tier: PASS` or `FAIL`. Then: Blocking, Fix before switch-on, Nits, Checks (numbered as above, with what you ran), Not reviewed. Plain words, no secrets, never print a token. Push the branch, end your last commit subject with the done marker the dispatch gives you.
