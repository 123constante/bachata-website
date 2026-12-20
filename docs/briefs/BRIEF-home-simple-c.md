# BRIEF: Organiser Home job C: gold dot on Switch pill + "answers left" line in the Switch sheet

Brief-version: 2
Design: https://claude.ai/artifact/JMCTuiPTPHWs5xcVH1vs1G (mockup v15, FROZEN, look = Design 2; page source docs/design/home-simple/mockup.html.md; spec docs/design/home-simple/spec-26-d2-switch-sheet.md and the Switch pill in spec-07). Build from the spec files, never from a description.
Size: 6 files, about 350 lines
Repo: 123constante/bachata-website. Base: the existing branch claude/home-simple-a (PR 3506, jobs A and B already on it; check: grep useR4Jobs and R4HomeMore). Add commits on top of it, no new branch, no new PR (owner decision 2026-12-20: Home must not go live half-built because the flags are on in prod). Push and report. Never merge or approve.
Plan source: plans/FEATURE-home-simple.md. Owner 2026-12-20: gold dot = keep, explain in the Switch sheet ("2 answers left · Finish your profile" under the dancer card). NO new switch, no database change.

## What main lacks
- Gold dot on the Switch pill (SwitchPill.tsx) when another role (dancer / teacher / DJ) has a required profile step left; a status line under that role's card in SwitchSheetV2.tsx (statusFact returns undefined today, line ~40). -- grep: statusFact

## What to build
0. Write INVENTORY.md first (docs/handover/home-simple-c-inventory.md): every state and option of SwitchPill.tsx, SwitchSheetV2.tsx and useProfileProgress, each with file:line, GAPs listed; report the coverage count at the end. Then the prod check (read only: node ~/.claude/bin/prod-sql.mjs --read): call my_profile_progress_v1(p_organiser_id) for a real organiser who is also a dancer and one who is not; record in docs/handover/home-simple-c.md the real shape: do steps for dancer/teacher/DJ come back, with area, required, done; declined[]; does the dancer area appear when the person holds no dancer role (my_roles_v1). If the shape does not give other-role steps: STOP and report, build nothing.
1. Dot rule (done sentence 5): shown only when a non-organiser area has a required step not done and not declined, and the person holds that role. Never on a finished or declined role; never on error (no dot). Source: useProfileProgress (shared/profileProgress.ts). Dot is the same shape as the bell badge (spec).
2. SwitchSheetV2: fill statusFact: under a role's card "N answers left · Finish your profile" (tap = that role's profile screen); nothing when finished or declined. Wording per spec 26.
3. Tests: dot for each area, declined, finished, not-held role, error = no dot; sheet line counts; tap target.

FAILURE LIST (tested): progress read fails; person has dancer role only; teacher declined; all done; two roles unfinished (count per card).

Screen check: 390x844 against spec 26 and the pill. Handover docs/handover/home-simple-c.md with Verified / Not verified.

## Files
- src/components/account/profiles/SwitchPill.tsx
- src/components/account/profiles/SwitchSheetV2.tsx
- src/modules/organiser/p3/r4/R4Shell.tsx (only if the pill needs a prop)
- src/components/account/profiles/__tests__/ (new tests)
- docs/handover/home-simple-c-inventory.md (new)
- docs/handover/home-simple-c.md (new)
