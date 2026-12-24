# BRIEF: the cream email box on the card doors (sign-in doors, PR 2 of 3)
Brief-version: 2
Branch: claude/signin-doors-p2
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 40%.
Size: 15 files, 1200 lines
Design: owner-approved drawing 2026-12-24. Its box is src/components/auth/SignInPanel.tsx (already on main); what goes where is written below.

## Goal
On each card door a signed-out visitor keeps the door's own information and gets the one cream email box under it, where the create / sign-in buttons are today. Email, 8-digit code, then the same link finishes as today. All behind the existing flag signinDoors (VITE_ENABLE_SIGNIN_DOORS). Off = exactly today, words included.

## What main lacks
- The box on the card doors -- grep: SignInDoor in src/modules/class-join, src/modules/teacher-claim, src/modules/ambassador, src/modules/organiser/p3/door/join

## Files
- src/modules/class-join/ClassJoinPage.tsx (class invite: both buttons become the box)
- src/modules/class-join/TeacherClaimPage.tsx (both links and the "so we can match you" line become the box)
- src/modules/teacher-claim/TeacherLinkClaimPage.tsx (whole signed-out button block, both variants, becomes the box; line under the heading: "Add your email. We send you a code. This link works once.")
- src/modules/teacher-claim/ClaimAnyonePage.tsx (same box swap for its two links)
- src/modules/ambassador/link/AmbassadorLinkPage.tsx, linkLandingModel.ts (signed-out: box instead of the action buttons; "Add your email, then join <City>. You stay on this page." and "Add your email to join"; guest line too)
- src/modules/organiser/p3/door/join/DoorJoinPage.tsx, doorJoinModel.ts (button becomes the box; signed-out title "Open the door for this night."; "Add your email and you stay on this page.")
- src/components/auth/SignInDoor.tsx (small additions only)
- tests

## The box
Lazy-load src/components/auth/SignInDoor.tsx with place="inline". Card doors use the panel defaults: title "Enter your email", line "Free, with no password. We email you a code.", button "Send my code". No "Sign in" words on these doors and no "I already have an account" link. Dead-link and signed-in states unchanged.

## Account and role rules (the risk)
The box never asks sign-in or sign-up. Before changing each door, trace in src/pages/Auth.tsx what its create button path (/auth?mode=signup&returnTo=...) ends up storing for a NEW account (pending_profile_role, PENDING_ROLE_INTENT_KEY, metadata, terms, teacher-link claim role choice) and what its sign-in path does for a returning one. After the box: a new person does the normal profile questions then returns to the same link; a returning account's role never changes; the claim / join / redeem runs exactly once. createUser is true wherever the door offers account creation today. If a door's create path stores something the box path cannot reproduce, keep that door's result correct and say how in the PR.
returnTo is exactly the string each door sends today (including the token). An emailed link instead of the code lands on the same link.

## Six situations (build and test each)
- Signed out: the only case that sees the box.
- No signal: message shown, email and code kept (SignInDoor does this; prove it on one door).
- Reload or Back: same email shows the code step, nothing re-sent; no new history entry. Two doors must not restore each other's code step wrongly: check the saved-step key.
- Second save: double tap sends once; claim / join / redeem runs once.
- Account type: new and returning account tested per door, by code and by link.
- Off or not loaded: switch off = today's screens; lazy chunk failure = existing retry.

## Do NOT touch
Ticket buying (picker, TicketsBlock, CodeBoxes styling), team invite, claim link, add-events, start-organiser, EmailCodeProof, going copy (those are PR 3, built in parallel), signed-in steps on these pages, useAuth, the Supabase client, migrations, workflows. Never merge or approve. Never run gh api: read files with git.

## Done when
Tests green; tsc, npm run lint, check:mojibake, knip, bundle/perf budgets and every applicable CI job run before the last push; at 390x844 and 320 wide with the switch on nothing spills. HTML entities in new JSX. One PR from claude/signin-doors-p2, repo PR template including "Verified on real data" (say what was not verified) and Phone QA. Commit subject ends "[worker-done <ticket>]". Report head sha and minutes taken.
