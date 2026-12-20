# BRIEF: Organiser Home job A: one jobs list, bell in the top bar (Design 2)

Brief-version: 2
Design: https://claude.ai/artifact/JMCTuiPTPHWs5xcVH1vs1G (mockup v15, FROZEN, look = Design 2; page source docs/design/home-simple/mockup.html.md; exact CSS, sizes and text per state: docs/design/home-simple/spec-*.md). This job builds specs 07-13, 26 (top bar part only), 27 (error). Build from the spec files, never from a description. The Today and Design 1 faces in the mockup are the OLD live look: do not build them.
Size: 11 files, about 700 lines
Repo: 123constante/bachata-website. Base: origin/main (the local checkout may be stale; work from origin/main). Branch claude/home-simple-a, one PR. Push and report. Never merge or approve.
Plan source: plans/FEATURE-home-simple.md (journeys, grid, SD1-SD9 accepted, done sentences, critic gaps). Owner 2026-12-20: "build this". NO new switch; the existing flag organiserMatchHome stays as is. No database change.

## What main lacks
- A bell with a jobs count and a jobs dropdown on organiser Home; the top bar on Home (R4Shell hides R4Header when matchHome). -- grep: R4HomeBell
- One jobs list shared by the hero and the bell: the jobs reads (invites, noTeachers, requests, Resend) live inside R4Home.tsx WaitingList, not in R4HomeMatch. -- grep: useR4Jobs

## What to build
0. Write INVENTORY.md first (docs/handover/home-simple-a-inventory.md): every job kind (r4WaitingOf: draft-no-place, draft, live-no-dates, no photo, teacher invite unjoined, class has no teacher, join requests), every state and option of the current WaitingList, R4Header (both versions) and the dancer bell (src/modules/dancer-app/shell/DancerBell.tsx), each with file:line. Build only after it exists; report the coverage count at the end.
1. Move the jobs reads up: one hook/helper (new file src/modules/organiser/p3/r4/useR4Jobs.ts) returns the r4WaitingOf list (CAP 5 + "and N more" count). R4Home.tsx calls it once and passes it to R4HomeMatch (prop) so the hero and the bell can never disagree. The old WaitingList (non-match Home) keeps working unchanged. Jobs that need flags keep them (organiserClassInvites, organiserNoTeachersCard). Cancelled events give no job (as today). Join-request jobs: editor only (owner or manager); a viewer sees the bell and the other jobs (owner click 2026-12-20, SD6). Today R4Home passes editor:true: pass the real role.
2. Top bar on Home only: R4Shell.tsx lines ~126/145: under matchHome render the R4Header (the :62 version, flags switchPillV2 etc.) with the Design 2 look from the spec: one 44px row, calendar link, the word "Organiser", bell on the right, Switch pill (logo + "Switch"). Other organiser tabs keep their header with the To do badge, untouched. Walk every other organiser tab to prove they did not change. Drop the "Home" title and "Next 3 events" wording only if the spec shows it gone (follow the spec).
3. Bell: new file src/modules/organiser/p3/r4/R4HomeBell.tsx. Count = this page's jobs PLUS other pages' to-dos (SD1; switchBadgeOf for other pages, jobs list for this page; one number, no badge when 0). Tap opens a small dropdown (spec 11/12/13): each job row = same words and same destination as the old Waiting row; empty state; cap 5 + "and N more" row. Resend runs in place: row needs busy and error text, typed nothing to lose. A tap on a job navigates and closes the dropdown; outside tap and Escape close it; focus returns to the bell.
4. Error and offline: a failed jobs read must not show a false "0" or an empty dropdown that looks like "all done": show the spec 27 error line with a Try again button. Offline: the existing no-signal banner shows; the bell still opens with the last known list.
5. Tests (vitest): useR4Jobs (7 kinds, cap 5 + more count, cancelled dropped, viewer drops join requests, flags off drop their kinds); bell count = jobs length + other pages; hero list and bell list identical; R4Shell shows the header on Home only and the old header on other tabs; error shows retry not 0; Resend busy + error.

FAILURE LIST (tested): 0 jobs; 1 job; exactly 5; 6+ (more count); same event with two jobs; Resend fails; Resend double tap; read error; offline; viewer; owner with two pages (other page has to-dos: count adds up); bell open while tab changes; browser back from a job screen returns to Home with fresh data (invalidate the jobs query on return).

Screen check from the first build job: 390x844 against the spec files, states bell closed (0 and 3 jobs), bell open 4 jobs, empty, cap, error. Handover docs/handover/home-simple-a.md with Verified / Not verified.

## Files
- src/modules/organiser/p3/r4/R4Shell.tsx
- src/modules/organiser/p3/r4/R4Home.tsx
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/r4Model.ts
- src/modules/organiser/p3/r4/useR4Jobs.ts (new)
- src/modules/organiser/p3/r4/R4HomeBell.tsx (new)
- src/modules/organiser/p3/r4/r4HomeMatch.css
- src/modules/organiser/p3/r4/__tests__/ (new tests)
- docs/handover/home-simple-a-inventory.md (new)
- docs/handover/home-simple-a.md (new)
