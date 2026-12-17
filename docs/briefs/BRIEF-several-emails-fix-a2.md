# Several emails: Keep screen height + stale test (review fix for #3445)

Branch: claude/several-emails-fix-a
Fix-of: #3445
Look-only, behind VITE_ENABLE_SEVERAL_EMAILS (off). Same PR, no new PR.
Size: 4 files, 15 lines
Design: https://claude.ai/artifact/DrhKeYymWyYHMTQMbcGtxE (boards Keep, Main)

FIRST `git merge origin/main` into the branch (it needs #3446, which edits the two SignInEmails files).

1. src/components/account/JoinViews.tsx: in `ROW`, `min-h-[44px]` becomes `min-h-[53px]`. In `H2`, add `leading-[1.4] tracking-normal`.
2. src/components/account/SignInEmails.tsx: in `ROW`, `min-h-[44px]` becomes `min-h-[53px]`.
3. src/components/account/__tests__/SignInEmails.test.tsx, "happy path: needs_login, can_join, kept is me = added": the sentence now lists the main email first ("You can now sign in with ma... or ot...."). Swap the two addresses in the expected text.
4. docs/handover/several-emails-fix-a.md: remove the claim that this PR changes TicketsEmailEntry (that is in #3448).

Checks: run the SignInEmails test file and tsc. Do not touch buttons' own min heights.
