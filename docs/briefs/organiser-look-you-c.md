Branch: claude/organiser-look-you-c
Size: 5 files, ~340 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Team list, Add someone and Person screens in the new look behind the You switch, OFF (group 6, part C)

Owner: "I want the exact build as the mockup" and "keep every working control" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, journey 4, screen 20 "Team": back "You"; ONE big number (people on your team) and ONE big orange button "Add a teammate"; list "On your team" (name, role underneath, no right value); list "Waiting to join" with a warn tag "Waiting". Screen 21 "Door helper" is already built in group 4 (`r4/R4DoorInviteV2.tsx`); do not touch it. Contract: `docs/design/organiser-look-arc.md` (sections 1, 2, 4, 5). Read `.claude/rules/dashboard-look.md` first. Work on a NEW branch from `main`. NEVER run `gh api`. Finished examples of the look: `src/modules/organiser/p3/r4/R4NightV2.tsx`, `src/modules/organiser/p3/tickets/look.css`. Switch `organiserLookYou` comes from part A or B; if not on main add the identical line to `src/lib/featureFlags.ts` (`organiserLookYou: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_YOU === 'true'`). LOOK ONLY: every organiser_team_* RPC, role change, remove, undo, invite, handover and join-request approve or decline stays exactly as today. Which Team screen is live: read `src/modules/organiser/p3/shell/P3Routes.tsx` (route `team`) and `r4/R4Team.tsx` first; the R2 variants (`R4TeamR2.tsx`, `team/AddSomeoneR2.tsx`, `team/PersonR2.tsx`) are used only behind their own flag. Skin whichever pair is reachable with each flag setting, as a scope class and CSS, no markup moves.

## What main lacks
- Team screens use old styling and the old accent. -- grep: team-look

## Files
0. Inventory first, commit as `docs/design/organiser-look-you-c-INVENTORY.md` (new): every list, row, state, class and inline style that touches colour, size, radius or font in every file this brief edits, plus `team/p3TeamBits.tsx`; file:line, what the new look sets; GAPs; coverage count.
1. NEW `src/modules/organiser/p3/r4/team-look.css`: rules scoped under `.team-look`, no `!important`, no #C2410C.
2. EDIT the Team list (`R4Team.tsx` and `R4TeamR2.tsx`): add class `team-look` to the root only when `flags.organiserLookYou`; with the flag on show the people count as the big number and keep "Add a teammate" as the one orange button; "Waiting to join" is its own heading. KEEP every control that exists today (role pickers, remove, undo toast, join requests, public toggle, share join link, door invite link). Never drop one to match the mockup.
3. EDIT `team/AddSomeone*.tsx`, `team/Person*.tsx` ONLY to add the scope class behind the flag. Headings colour #1d0a03 set explicitly (global `h2` colour is light; see `docs/briefs/organiser-look-night-h2.md`).
4. NEW `src/modules/organiser/p3/r4/__tests__/teamLook.test.tsx`: TESTS FIRST. Flag off = markup equal to main. Flag on = same markup plus the class (and the count and button as above). Faces: just you, 3 people, waiting invite, join request, failed load, no page, owner vs non-owner seat, removed toast.

## Must hold
Roles, permissions, gates and reasons unchanged; a control that cannot work is disabled with its reason; every empty state says what to do. Typed input never lost on error.

## Do not touch
supabase/**, workflows, scripts/**, .env*, `r4/R4DoorInviteV2.tsx`, part A files (`r4/R4Shell.tsx`, `r4/r4Model.ts`), part B files (`you/**`), `shared/teamModel.ts`, `shared/teamRules.ts`, `r4TeamModel.ts`, `r4TeamR2Api.ts`, Teacher/DJ dashboards.

## Tokens (exact)
As part B: muted #5f5248; headline 28px/700 #1d0a03; big number 72px bold; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button white with 1px #e4dbd2 border; danger white with red #9a1c1c text; accent text on white #a8461a; border #e4dbd2; card radius 20px; list row min-height 56px with dividers; tag warn bg #fde8dc text #8a3510, ok bg #e2f4ea text #17663f; page white; light only. Tap targets >= 44px explicit px. HTML entities in JSX. Never #C2410C.

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/r4 src/modules/organiser/team` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. Flag OFF = byte-identical markup and behaviour (snapshot). PR body from template with a "Verified on real data" block and an honest "Not verified". Final commit subject ends `[worker-done <ticket>]`. Title `feat(organiser): Team new look (flag VITE_ENABLE_ORGANISER_LOOK_YOU off)`.
