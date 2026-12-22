# BRIEF: "Set up my profile" card on the remaining no-profile screens (P499)

Brief-version: 2
Design: existing shipped component src/modules/setup-profile/SetupPromptCard.tsx, used unchanged (owner YES 2026-12-22); no new screen design
Size: 8 files, about 150 lines
Repo: 123constante/bachata-website. Base: origin/main. Branch claude/p499-setup-card. Open one PR. Never merge or approve. Never run `gh api` (it stalls on a permission prompt): read this brief with git fetch + git show.

## What main lacks
- A signed-in person with NO dancer profile is still sent only to WhatsApp on some screens, with no way to set up a profile -- grep: SetupPromptCard (only /app, class join and organiser join have it)

## Step 0: INVENTORY.md first
Before building, write docs/handover/p499/INVENTORY.md: every screen that can meet a signed-in viewer with no dancer profile (search the whole app, not only the four below), each with its states and file:line, GAPs listed. End it with a coverage count (places found / places changed). Commit it in the PR.

## What to build
For each place below, find the branch where the viewer is signed in and has no dancer profile. Show <SetupPromptCard /> there, replacing the WhatsApp-only instruction. Other states (organiser, signed out, unfinished profile, errors, loading) stay exactly as they are.
1. DancerHome no-profile screen (near line 209 of the file that defines it).
2. src/modules/areas/teacherProfileCheck (TeacherProfileCheck) no-dancer-profile state.
3. Going button / going state (src/modules/going) no-profile state, where it paints on the event page.
4. Level rating gate: src/lib/profileCompletion.ts and GateNotice in src/components/LevelRatingPrompt.tsx, no-profile case only. PR #3527 recently changed LevelRatingPrompt.tsx: keep your edit inside GateNotice.
If a place has no such state in current code, say so in the PR body and change nothing there. Home claimCard: leave as is.
The event page must not grow its first load: import the card lazily if perf budgets or the puller check object. A dancer-app isolation guard may object to shared seams: run it.
Tests: one per place (no profile shows the card; finished profile and signed out do not). Run touched tests, tsc, knip, and the checks CI runs.

FAILURE LIST: card shown while the profile check is still loading; card shown to an organiser-only or signed-out visitor; offline tap (the card already handles it, do not wrap it); the return path after set-up not being the current page.

## Files
- src/modules/areas/teacherProfileCheck/TeacherProfileCheck.tsx
- src/components/LevelRatingPrompt.tsx
- src/lib/profileCompletion.ts
- src/modules/going/GoingButton.tsx
- src/modules/going/goingState.ts
