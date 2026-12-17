# BRIEF: several emails, before switch-on B: invites after the swap

Size: 3 files, about 90 lines
Design: https://claude.ai/artifact/DrhKeYymWyYHMTQMbcGtxE (mockup v4, FROZEN). No new screen, no new wording.
Lane: careful. Branch: claude/several-emails-before-on-b. Base: origin/main.

## Goal
With VITE_ENABLE_SEVERAL_EMAILS on, an invite sent to a person's added email shows "wrong account" and loops, because signing in with that email swaps back to the main one. Accepted rule S6: invites to any joined email count.

## Build (check against origin/main first; line numbers were read at 767985dff)
1. src/modules/admin-organisers/join/JoinPage.tsx: with the flag on, load `fetchSigninEmails()` (src/lib/signinEmails.ts), pass all the person's emails to the model. While loading stay on "checking"; on failure fall back to `user.email`.
2. src/modules/admin-organisers/join/joinModel.ts (about l.275): accept a hint that matches any of those emails.
3. Also in JoinPage.tsx (about l.329-344): the reload re-check can race `verify`. Move the `recheckStarted` line above the `flags.severalEmails` block.
4. One new test file. Run it against the unfixed code first and say it failed.

With the flag off behaviour must be byte-for-byte the same: no extra request.

The server still compares the main email only (`redeem_organiser_invite_v1`, `redeem_dancer_invite`); that is a separate admin ticket. Do not work around it here.

## Rules
Typed input is never lost on an error. No email or token in logs or storage. Files over 2 KB go through scripts/safe-edit.py. Do not edit any other file.

## Definition of done
Unit tests and tsc green, pushed. Do not open a PR (the bot opens it). Handover: what changed, what you did not verify.
