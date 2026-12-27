# Handover: hunt follow-ups 1 (dt_c8953e55321d)

PR #3764, branch `claude/hunt-fu1`. Done: brief items 2 and 3. Item 1 was already on main.

**Left:** the PR still has the bot stub body. The worker could not edit it (`gh pr edit` needs GraphQL; the task bans `gh api`). Paste everything below the line into PR #3764.

tsc run on the final code commit (`npm run typecheck`): 0 errors.

---

## Summary
Two of the three follow-ups from the 2026-12-26 bug hunt reviews. No database change.

- **Raffle door stale reply.** Only the latest check may set the screen. One exception: a confirmed admit happened on the server, so "Admitted" always shows, even if sign-in changed while it was in flight (found by `/code-review`).
- **Raffle entry wording.** "Try again in a few minutes" is now "Try again later" (both strings).
- **Invite double tap (B89): nothing to do.** `main` already guards `copy` and `whatsapp` with a `minting` ref in `AddSomeoneR2.tsx`, with tests for a double tap inside one frame (#3754). The brief looks for the name `copying.current`; a second guard was not added.

Tests: the two stale-reply tests and the admit-during-sign-in-change test failed on the old `RaffleDoor.tsx` before the first fix. The admit test was then changed to expect "Admitted" after the review finding. `RaffleEntryDialog.roletap.test.tsx` changed only for the new words.

## Verified on real data
- Shapes surveyed: read-only counts on prod: raffle entries 1227 active, 87 erased, 1 ineligible; pool dance_role 651 empty, 23 Follower, 19 Leader, 2 Lead and Follow; 325 wins.
- Checks run: test:unit at the first commit 44720 passed, 17 failed in five contract and integrity files this PR does not touch; after the review fix the raffle door and raffle dialog tests 148 passed. typecheck, knip, mojibake and dancer-area isolation pass. npm run lint has 8 of 40 links red, the same 8 as main.
- NOT verified: the real door RPCs, a real account switch, CI on GitHub at the time of writing. `tsc --noEmit -p .` was blocked by a repo hook (it compiles no files); `npm run typecheck` was run instead. The repo git hooks are not executable in this clone and did not run.

## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways scroll.
- Walked: raffle door on the local dev server with mocked RPC replies, signed out: Valid prize, "I am door staff", Admit, Admitted.
- Not verified: a real phone, the Vercel preview, the two new wording strings on screen (they are shorter than the old ones; covered by tests).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBPuDRK2KGaxz8fvpy
