Brief-version: 2
Branch: claude/organiser-app
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 15 files, 1200 lines
Design: the frozen mockup on this branch, prototype/organiser-app/app.html; spec per case in prototype/organiser-app/spec/*.md and *.png (case list in cases.json). Build from the spec, never from a description.

# Organiser app, job A of 2: new bar, soft white look, Events tab, event screen, draft screen

Owner approved the whole app drawing. No feature switch: the new screens replace today's for everyone; undo = revert the PR. No database change here. Read prototype/organiser-app/FEATURE.md (journeys, decisions D1-D15, done list) and code-map.md (where everything is today) first.

## What main lacks
- an Events / Money / More bar -- grep: OrgAppBar

## Files
- src/modules/organiser/p3/shell/P3Routes.tsx
- src/modules/organiser/p3/r4/R4Shell.tsx
- src/modules/organiser/p3/r4/r4Model.ts
- src/modules/organiser/p3/r4/R4Home.tsx
- src/modules/organiser/p3/r4/R4HomeBell.tsx
- src/modules/organiser/p3/r4/useR4Jobs.ts
- src/modules/organiser/p3/r4/R4Night.tsx
- src/modules/organiser/p3/data/home.ts
- src/modules/organiser/p3/app/OrgEventsScreen.tsx (new)
- src/modules/organiser/p3/app/OrgEventScreen.tsx (new)
- src/modules/organiser/p3/app/OrgDraftScreen.tsx (new)
- src/modules/organiser/p3/app/__tests__/orgApp.test.tsx (new)

Other files you must touch (tests that assert the old screens, CSS import, redirects): change them and name each in the PR body. Do not touch src/modules/organiser/p3/v2/ (editor) or p3/new/: other drawings own them; use their exports only.

## Done when
1. Bar is Events / Money / More on the organiser screens; a manager sees no Money tab. In this job, Money opens today's Tickets screen and More opens today's You screen (job B replaces both).
2. Events tab matches cases events-*, bell, bell-empty, switch. It replaces today's Home, Events and Tickets tabs; old addresses still resolve.
3. Event screen matches event-* cases; each row opens today's real screen (Edit = today's editor, course = course editor; tickets = the tickets screen; guest list, raffle, cancel night, door, share = today's).
4. Tickets and prices, People coming (with search), Who is in, Past events match their cases, built from today's data and components.
5. Draft screen matches draft-* cases; "Put it live" publishes with the existing go-live command, or opens the fix screen when the go-live check refuses. Delete draft: owner only.
6. Cancelled nights and running festivals: read the new additive keys `home_cancelled_nights` (per series) and `end_date` (on next_dates) from organiser_home_v1, and `day_offset` on programme sessions. All three may be absent (server change ships separately): then behave as today. Today's classes show only day_offset = today - occurrence_date.
7. Every action points at something real. A mockup fact with no source (code-map section 2 lists them) is left out and named in the PR body, never faked. People kind = the ticket type name; "Guest list" for guest-list names.
8. Loading, error and offline use the one standard state; load error matches events-error. Nothing spills sideways at 320 wide.
9. Unit tests for each data shape: none, one, two tonight, draft, cancelled, past, running festival, manager. Run unit tests, typecheck, lint, build, and the e2e specs listed in code-map section 4 that touch changed screens (with no match flags set, as CI does).
10. PR (draft, do not merge): body from the template, lists what is wired, what is not, the six situations, and ends with a tap table (button | destination | new/OLD).

## Rules
- Exact CSS, sizes and words from the spec; explicit px (the site root is 13.5px on phones). HTML entities in JSX. The mockup's font stack applies inside these screens only.
- The soft white look (D1) covers Events, Money, More and the event screen; inner forms and editor keep today's look. This brief beats .claude/rules/dashboard-look.md and design-density.md where they differ.
- The drawn pick bars (day type, owner/manager) are not part of the app.
- Money words live today: Refund / Decline. Ticket prices are shown to managers; money totals and payouts are not.

## Six situations
- Signed out: sign-in guard, returns to the same address.
- No signal: standard load-error state with Try again; nothing is changed.
- Reload or Back: same screen from its address; Back goes to the previous screen.
- Second save: Put it live, Delete draft and refund buttons are off while sending; no double command.
- Account type: owner sees all; manager no Money tab, totals or payouts; contributor sees an empty state saying ask the owner.
- Off or not loaded: loading state, never blank; new server keys absent = behaves as today.
