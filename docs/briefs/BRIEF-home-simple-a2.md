# BRIEF: Organiser Home job A2: fix review BLOCK on PR 3506 (jobs hook shared once)

Brief-version: 2
Design: https://claude.ai/artifact/JMCTuiPTPHWs5xcVH1vs1G (FROZEN). Specs: docs/design/home-simple/spec-*.md. Build from spec files.
Size: 6 files, about 150 lines
Repo: 123constante/bachata-website. Base: the existing branch claude/home-simple-a (PR 3506): add commits on top, no new branch, no new PR. Push and report. Never merge or approve.
Plan source: plans/FEATURE-home-simple.md. NO new switch; no database change.

## What main lacks
- One shared jobs hook call: R4Home.tsx calls useR4Jobs and R4HomeBell.tsx (R4HomeTopBar) calls it again, so Resend state is split and InviteReadySheet shows only in the bell. -- grep: useR4Jobs\(
- A guard for "N more jobs" when the bell is not rendered. -- grep: R4_BELL_OPEN

## What to build
0. INVENTORY: append to docs/handover/home-simple-a-inventory.md every place useR4Jobs is called and every place jobs.resend / InviteReadySheet is used (file:line) before editing.
1. HIGH: call useR4Jobs ONCE for the Home screen and share it (React context provided in R4Shell or R4Home, read by hero and bell; or bell takes jobs as a prop). Resend from the hero must show InviteReadySheet; one busy state across hero and bell (second tap ignored from either). Test with the REAL wiring (do not mock InviteReadySheet to null): Resend in hero shows the sheet; Resend in hero then bell row = one send.
2. MEDIUM: when the Design 2 top bar is NOT rendered (any of switchPillV2 / switchSheetV2 / dashboardSwitchR4 off while organiserMatchHome on), keep the old inline waiting list in R4HomeMatch and hide "N more jobs" (no dead button). Test both flag states.
3. MEDIUM: drafts. Check spec 08 and old WaitingList (filtered drafts out via short). Make sure an unfocused draft is never both the "Next job" hero and in the Drafts block; if the spec does not make drafts jobs, filter them as before. State the finding in the handover.
4. LOW: join-request read in useR4Jobs.ts must be enabled only for owner/manager (isJobEditor(role)); a viewer's read error must not set failed (list_organiser_access_requests_v1 throws not_authorised for non-editors).
5. LOW: on Home mount also invalidate the Home data key (ORGANISER_HOME_KEY) so place/dates/photo/draft jobs are fresh after back from a job screen, or prove every save already clears it (file:line).
6. Then the job A leftovers: real-data shape survey (read-only, counts only: pages with 0/1/5/6+ jobs, owners with two pages, viewers) in docs/handover/home-simple-a.md; do NOT run a browser walk (the planner walks it).

FAILURE LIST (tested): Resend in hero succeeds shows sheet; Resend fails shows error in hero; double tap across hero and bell; viewer opens Home (no error line); flags partly off (no dead button).

Tests: only the r4 __tests__ folder plus tsc on the changed files. Handover: update docs/handover/home-simple-a.md Verified / Not verified.

## Files
- src/modules/organiser/p3/r4/R4Shell.tsx
- src/modules/organiser/p3/r4/R4Home.tsx
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/R4HomeBell.tsx
- src/modules/organiser/p3/r4/useR4Jobs.ts
- src/modules/organiser/p3/r4/__tests__/ (tests)
- docs/handover/home-simple-a.md
- docs/handover/home-simple-a-inventory.md
