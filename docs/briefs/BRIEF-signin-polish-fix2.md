# BRIEF: sign-in polish fix round 2 (PR #2707 review r2 finding 1)

Repo: Website. Branch: claude/signin-polish (existing, PR #2707 open; push more commits to it, do NOT open a new PR). One PR. No new switch.
Size: 2 files, 40 lines max (src/components/MagicLinkConfirmation.tsx, src/pages/__tests__/AuthCodeStep.test.tsx or tests/client/authSigninPolish.test.tsx).
Review: round 2 verdict PASS WITH NITS. One in-scope finding, rest left alone.

## Finding
MagicLinkConfirmation.tsx (~196-202 and ~242-246). After a "We could not check that code" error (network failure or 429, i.e. NOT an invalid-code answer) the code stays in the box with `lastTried.current = code`. Pasting or autofilling the SAME code then does nothing and silently clears the error. Typing all 8 digits by hand works. On main the box was cleared so paste worked. A code that was never judged invalid must be resubmittable.

## Change
1. In the branch of verify that handles "could not check" (not invalid, not expired), set `lastTried.current = ''` so the same code can be sent again. Invalid-code behaviour unchanged (same wrong code still not re-sent).
2. One test: first verifyOtp rejects with a network-type error; then the same full code is pasted/changed back in and verifyOtp is called a second time. It must fail on the current branch head first. The existing test that the same WRONG code is not sent twice must still pass.
3. Do NOT touch anything else (no iOS paste handler, no select-all change, no logo).

## Rules
HTML entities in JSX. Source files over 2 KB via scripts/safe-edit.py. Run npm run check:mojibake, tsc on touched files. Final commit subject ends with the worker-done marker from the dispatch text. Update the handover doc docs/briefs/HANDOVER-signin-polish.md with one line. Do not merge.
