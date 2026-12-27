# Brief: Ticket link page /t/<code>
Brief-version: 2
Branch: claude/ticket-link-page
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 12 files, about 600 lines of new code, plus the drawing moved in
Design: https://claude.ai/artifact/RR2APePmkKWGJGD8sbqeJL (owner said "build this"). The drawing's own files are the screen: branch draw/ticket-qr-link, prototype/ticket-qr-link/.

## Goal
A phone camera that opens https://www.bachatacalendar.co.uk/t/<64 hex code> lands on a useful page: staff check the ticket in, everyone else sees only "This is a ticket".
Full checklist (journeys, data sources, screen x situation grid, silent decisions, done sentences): docs/briefs/FEATURE-ticket-qr-link.md on the same brief branch. Read it first; it is binding.

## What main lacks
- no page opens when a phone camera reads a ticket link -- grep: TicketLinkPage

## Files
- src/components/AnimatedRoutes.tsx
- src/components/catchallClientPaths.ts
- src/lib/doorLink.ts
- src/lib/joinAsk.ts
- src/lib/doorNight.ts (new)
- src/modules/ticket-link/TicketLinkPage.tsx (new)
- src/modules/ticket-link/TicketLinkView.tsx (new)
- src/modules/ticket-link/TicketLinkBar.tsx (new)
- src/modules/ticket-link/ticketLink.css (new)

## What to build
1. First: `git fetch origin draw/ticket-qr-link && git merge origin/draw/ticket-qr-link`. Then `git mv` prototype/ticket-qr-link/views/{TicketLinkView.tsx,TicketLinkBar.tsx,ticketLink.css} to src/modules/ticket-link/ and point the prototype's imports there. Markup, CSS values and words stay exactly as drawn. Small additions for wiring only (for example the Undo button's click handler). No rewrite.
2. TicketLinkPage.tsx holds all data reads and builds the view's `TicketLinkState`. Slim logo bar, no site header or footer. Route /t/:code, client path in catchallClientPaths. Page is noindex and no-referrer, as DoorJoinPage is. Sign-in box as DoorJoinPage does it, including the signinDoors switch.
3. Reuse the door module's reads and result words (src/modules/organiser/p3/door/data.ts, model.ts, join/doorJoinApi.ts) and useEventWorkspace for event name and night. Do not copy them.
4. A code that is not 64 lower or upper case hex: public view, no reads, no calls.
5. Never check in on open, reload or Back. Only a tap calls ticket_check_in_v3, with no night argument. Undo (organiser/admin only) calls ticket_undo_check_in_v1.
6. src/lib/doorNight.ts: one pure function for "not open yet" = night date after today (Europe/London) AND start more than 6 hours away. The page shows no Check in button then. A later job reuses it on the live door screen; do NOT change the door screen now.
7. Sign-in return: /t/<64 hex> must be accepted everywhere a door return path is (isDoorReturnTo and its users), so a new or unfinished account signs in and lands back on the same ticket.
8. Secret paths: /t must be a 'token' type in src/lib/joinAsk.ts RULES, so signup_sources never stores a ticket code. Also check nothing else records the raw path (analytics, error reports, sign-in URLs); scrubPathSecrets already covers 64 hex.
9. Tests, each failing without the change: return rule; joinAsk drops the /t path; night rule (days before, just after midnight, on the night); every view state chosen from faked read results, including a failed read (Try again, never "not staff"); a double tap calls check-in once.

Out of scope: QR drawers, emails, the live door screen.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (exceptions: tests beside those files, and import paths inside the drawing folder). Never run `gh api` (it hangs on a permission prompt); read this brief with `git fetch origin brief/ticket-link-page && git show FETCH_HEAD:docs/briefs/BRIEF-ticket-link-page.md`.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public view; "I am door staff" shows sign-in; after it, the same ticket.
- No signal: a tap shows the NO SIGNAL card with Try again; a failed read shows Could not load with Try again.
- Reload or Back: never checks in again; an already-used ticket says when it was checked in.
- Second save: the button locks while checking; a repeat answers ALREADY IN.
- Account type: organiser owner/editor and admin see the staff view; a door helper sees one button per open door; buyer, stranger and other organisers see the public view.
- Off or not loaded: no switch. Loading state as drawn until reads settle; organiserTicketing off does not change the page.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.

## Prototype checklist
- [ ] Slim logo bar (logo is not a link)
- [ ] Staff view: event, night, type, first name, Check in button (locks while Checking)
- [ ] Staff view: no name / already in / not open yet / another night (no Check in where drawn so)
- [ ] Helper view: one button per open door / "no open door"
- [ ] Public view: I am door staff (opens sign-in box) / My tickets / email line
- [ ] Result cards: Open door screen / Try again / Check again / Undo check-in
- [ ] Loading and Could not load (Try again)

End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.
