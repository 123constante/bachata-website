# BRIEF: several emails, before switch-on A: settings and swap fixes

Size: 5 files, about 180 lines
Design: https://claude.ai/artifact/DrhKeYymWyYHMTQMbcGtxE (mockup v4, FROZEN). No new visible element, no new wording.
Lane: careful. Branch: claude/several-emails-before-on-a. Base: origin/main.

## Goal
Fix the review leftovers that can hurt a real person once VITE_ENABLE_SEVERAL_EMAILS is on. Everything stays behind that switch.

## Build (check each line against origin/main first; line numbers were read at 767985dff)
1. src/components/account/SignInEmails.tsx
   - Remove sheet stays busy until the refetch ends (about l.148-152): clear busy before awaiting `invalidateQueries`.
   - A first load failure hides "Change main email" and the pending state (about l.98-108): keep a way to reach Change main email from the error card, using only controls that already exist in the mockup. If that needs a new control, skip this one item and say so in the handover.
   - Long email: the sheet text cannot break (about l.239-241): add `break-all` to it. Rows may keep truncating.
   - The section error boundary reports nothing (about l.38-40): call `reportClientErrorLazy(error)` in `componentDidCatch(error)`.
   - Choosing "Change main email" does not clear `addFailed` (about l.204): clear it.
   - Fix the stale prop comment (about l.49).
2. src/components/account/DeleteEmailsNote.tsx (about l.14-16): with no `user.email` the note must not start with " and ".
3. src/components/account/AddEmail.tsx (about l.173, 201-219): the "joined" notice is set after `swapAway(false)`, so it can be missed. Set it first and release it if the swap fails.
4. src/lib/accountSwap.ts (about l.140-168): sign-out while an ask is in flight lets a late `joined:false` put the id back in `settled`. Count sign-outs in `forgetSettledSwaps` and skip `settled.add` if the count moved.
5. One new test file covering items 1-4. For each bug, run the new test against the unfixed code first and say it failed.

## Rules
Typed input is never lost on an error. No email, token or token_hash in logs or storage. Use HTML entities in JSX. Files over 2 KB go through scripts/safe-edit.py. Do not edit any other file, `index.css` or the shared SheetView.

## Definition of done
Unit tests and tsc green, pushed. Do not open a PR (the bot opens it). Handover: what changed per item, what was skipped, what you did not verify.
