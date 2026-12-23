# Brief: front door for organisers, site job 1B (tests, emailed link, signed-out rule, walk, green checks)
Brief-version: 2
Branch: claude/organiser-doors-build
Lane: careful, Opus. Repo 123constante/bachata-website. Same branch and same PR (#3571) as site job 1.
Size: 12 files, 1400 lines
Design: https://claude.ai/artifact/CSwX1zt1D7oHvgsgvAqmVy (owner said "Build this" 2026-12-22; the mockup is FROZEN).

Read with git, never with `gh api`:

    git fetch origin claude/organiser-doors-build brief/organiser-doors-build claude/organiser-doors
    git show origin/brief/organiser-doors-build:docs/briefs/organiser-doors-build.md
    git show origin/brief/organiser-doors-build:docs/briefs/organiser-doors-build-contract.md
    git show origin/claude/organiser-doors-build:docs/handover/organiser-doors-build.md

The job 1 brief stays in force (what to build, the refusal words, "Tests required", "Do NOT touch"), except where this page says otherwise.

## Inventory first
Read prototype/organiser-doors/INVENTORY.md and CHECKLIST.md, then the handover above. Job 1 wrote the 12 screens; it wrote no door tests and walked nothing. Put the coverage count in the PR body block: how many of done sentences 2, 3, 4, 5, 9 and 10 are now proved, and by which test.

## Goal
The door that job 1 wrote is proved by tests and a phone-size walk, the emailed sign-in link lands back on it, a signed-out save goes back to the email step, and the PR checks are green.

## What main lacks
- extends: the emailed sign-in link returns a person to the set-up door. -- src/pages/AuthCallback.tsx
- extends: the door address counts as a task path for a returning account. -- src/lib/auth-otp-routing.ts
- extends: tests for the set-up door. -- src/modules/organiser/doors/doorModel.ts

## Files
- src/modules/organiser/doors/ (the five files of job 1, plus new tests)
- src/pages/AuthCallback.tsx
- src/lib/auth-otp-routing.ts
- src/modules/organiser/shared/VenueAddSheet.tsx (tests; fixes only if the walk or a test shows one)
- docs/handover/organiser-doors-build.md
Another file is allowed only if the work cannot be done without it; say why in the handover.

## What to build, in this order. Commit and push after each item.
1. Tests: the whole "Tests required" list of the job 1 brief.
2. Signed-out rule (this overrides the contract page). A signed-out call never answers `not_authenticated`. PostgREST answers HTTP 401 with code 42501, "permission denied for function <name>". Treat exactly that pair as signed out, on the final save, the venue check and the uploads: go back to the email step, keep every typed answer and both uploaded links. See how src/modules/organiser/p3/onboarding/pageModel.ts (about line 514) handles it. Test it, and assert the typed input is kept.
3. Emailed link. A NEW account coming back from the emailed link is sent to /finish-profile (or the dancer questions) instead of the door. A RETURNING account loses the way back. Both must land on the door at the name step with the typed answers. The handover's "Left" item 2 has the trace; check it against current code first. Change only what the door address needs: every other return address must behave exactly as today, and a test must say so. Test in the style of src/pages/__tests__/AuthCallback.poster.test.tsx.
4. Red checks on the PR (knip, gate, unit). Run each and fix the cause, never by weakening a check. look.css: the check that rejects a stylesheet reached only through a lazy import has its own list; adding one entry to that list is allowed (this overrides "scripts/** do not touch" for that one line only). knip: exports the new tests use are fine; unexport the rest.
5. Prototype folder. Remove prototype/organiser-doors from THIS branch with `git rm -r` (it stays on claude/organiser-doors, PR #3570). Never edit a file in it. First check that nothing that ships or any test imports from it.
6. Walk every one of the 12 screens and the add-venue sheet at 390x844 and at 320 wide, with the server faked and the switch on. Compare each screen with the picture in `git show origin/claude/organiser-doors:prototype/organiser-doors/spec/<case>.png` (cases 01-07 and 15-34). Fix every visible difference and anything that spills sideways. Host fonts differ between machines: judge layout, sizes, colours and words.
7. Handover: rewrite docs/handover/organiser-doors-build.md: done, left, decisions, and a fresh "PR body" block (same sections as job 1's, with the per-job CI table, coverage count, "Words not in the mockup", tap table, and honest NOT verified). Write it with a file tool, not through a shell string: job 1's lost its code words that way. You cannot edit the PR text; the lead pastes it.

## Do NOT touch
Everything on the job 1 brief's list (with the one exception in item 4). No database change, no workflows, no .env files. Job 2's screens and the site's entrance buttons.

## Done when
- Every "Tests required" line has a passing test, and the signed-out and emailed-link tests fail against the code as it was before your change.
- The knip, gate and unit checks on PR #3571 are green, and any red left is shown to be red on main too.
- The 12 screens were walked at 390x844 and 320 wide, and the handover lists each with its result.
- The handover holds the PR body block; the last commit subject ends with the [worker-done ...] marker.

If you run short of context: push what you have and write the handover first.
