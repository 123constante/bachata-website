# Brief: front door for organisers, site job 2B (walk, lint, knip, green checks, PR text)
Brief-version: 2
Branch: claude/organiser-doors-build
Lane: careful, Opus. Repo 123constante/bachata-website. Same branch and same PR (#3571) as site jobs 1, 1B and 2.
Size: 10 files, 600 lines
Design: https://claude.ai/artifact/CSwX1zt1D7oHvgsgvAqmVy (owner said "Build this" 2026-12-22; the mockup is FROZEN).

Read with git, never with `gh api`:

    git fetch origin claude/organiser-doors-build brief/organiser-doors-build2 claude/organiser-doors
    git ls-tree -r --name-only origin/brief/organiser-doors-build2 -- docs/briefs
    git show origin/claude/organiser-doors-build:docs/handover/organiser-doors-build.md

The job 2 brief (and its contract page) stays in force, including "Six situations" and "Do NOT touch", except where this page says otherwise.

## Inventory first
Before you change anything: read prototype/organiser-doors/INVENTORY.md and CHECKLIST.md (origin/claude/organiser-doors; INVENTORY.md is already written, do not rewrite it) and the top half of the handover above (job 2, PARTIAL). Job 2 wrote all five parts with unit tests. It opened no browser, ran no CI job steps and wrote no PR body. Do not rebuild anything. End the handover with a coverage count: how many of cases 08-14 and 35-44 were walked and how many match, with any GAP listed.

## Goal
Job 2's screens are walked at phone size and match the drawn pictures, the PR checks are green, and the PR body is ready to paste.

## What main lacks
- extends: the phone-size walk covers cases 08-14 and 35-44. -- tests/e2e/walk-organiser-doors.spec.ts
- extends: the door passes the repo's lint ratchet. -- src/modules/organiser/doors/DoorPage.tsx

## Files
- tests/e2e/walk-organiser-doors.spec.ts
- src/modules/organiser/doors/ (fixes only)
- src/modules/organiser/shared/components/PublicClaimCard.tsx (fixes only)
- src/modules/admin-organisers/ (fixes only)
- docs/handover/organiser-doors-build.md
Another file is allowed only if the work cannot be done without it; say why in the handover.

## What to build, in this order. Commit and push after each item.
1. ESLint: clear the new "setState in an effect" errors (ClaimDoor.tsx about line 90, DoorPage.tsx about lines 95 and 125) without changing behaviour and without a disable comment. The existing tests must still pass.
2. knip: `npm ci --ignore-scripts`, then `node scripts/check-knip.mjs`. Unexport what nothing outside the file and its tests uses; exports that tests use are fine.
3. Walk at 390x844 and at 320x568, switch on, server faked: cases 08-14 and 35-44 (44 cases live in prototype/organiser-doors/spec/ on origin/claude/organiser-doors). Hold each next to its picture and fix every visible difference and anything that spills sideways. Look hard at: the card on the dark public page, the claim and code panels inside it, the white list panel inside the admin page, the second line in rows (cases 21-23 and 34: the small text should start at y 230), the focus ring in case 05. Known intended difference: the group heading of case 43 is dark.
4. Switch-off proof: a build with VITE_ENABLE_ORGANISER_DOOR off holds no ClaimDoor, DoorLook or look.css chunk. Say how you checked.
5. Run every CI job step that applies to this PR (read .github/workflows) and the full unit suite. Fix causes, never weaken a check. Any red left must be shown to be red on main too.
6. Handover: rewrite docs/handover/organiser-doors-build.md: done, left, decisions, all "Words not in the mockup" from jobs 1, 1B and 2, and one fresh "PR body" block for the whole PR (same sections as job 1B's, with the per-job CI table, the coverage count of the done sentences with the proving test, the tap table and an honest "Not verified"). Write it with a file tool, not through a shell string. You cannot edit the PR text; the lead pastes it.

## Six situations
This job adds no screen and no save. Each line is what job 2 built; your fixes must keep it, and the walk and tests show it.
- Signed out: a save or send goes back to the email step with typed input kept.
- No signal: the screen says so in words and keeps what was typed.
- Reload or Back: stored answers come back; a proof of the mailbox holds only under job 2's rule.
- Second save: a second tap or a repeat send makes no second page or request.
- Account type: a signed-in dancer with no dancer profile can claim; no dancer questions for an organiser link.
- Off or not loaded: with the switch off every screen is as on main.

## Do NOT touch
Everything on the job 2 brief's list. No database change, no workflows, no .env files. The site's entrance buttons. src/lib/authRouting.ts (another job owns it today). Never add prototype/organiser-doors to this branch.

## Done when
- Cases 08-14 and 35-44 walked at both sizes, each listed with its result in the handover.
- The checks on PR #3571 are green, or each red one is shown red on main too.
- The handover holds the PR body block; the last commit subject ends with the [worker-done ...] marker.

If you run short of context: push what you have and write the handover first.
