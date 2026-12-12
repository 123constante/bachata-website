# HANDOVER ev-shell W5a: the night page body is a timeline

Flag `organiserMatchEventPage` on, night view (`!every`), weekly and one-off: `EditorV2` draws `v2/NightBody.tsx` (new) instead of `NightCard` + `OneOffBody`. Flag off is unchanged.

## Done
- `NightBody.tsx` + `nightBody.css`: `NightTimeline` reused (new optional `person` prop in `new/SheetSession.tsx`; new-night screen unchanged), "+ Add a class or party", chips Venue / Tickets / Flyer / Video / Description, `NightCancelArea` kept. `NightHub` and `GoLiveBar` kept (GoLiveBar now also for a draft one-off night view, since `OneOffBody` no longer draws it).
- Sessions read with `useDateProgramme`, saved as one `programme` step (same as `WhenSheet`), opened with `SessionSheetV2` ctx night.
- Chips: Venue = `WhereSheet` night, Tickets = `onOpenTickets`, Flyer and Video = `FlyerSheet`, Description = `AboutSheet` night; same save and back-to-usual commands as `NightCard`.
- Test: `v2/__tests__/nightBody.flag.test.tsx` (flag on weekly and one-off, empty programme, flag off).

## GAPs (not drawn, would need more files)
- Person tags "Invited" and "Expired": the class-invites list read (`listClassInvites`) is not exported from `ClassInvites.tsx`. Only "Not claimed" is drawn.
- Forward-teachers question ("all later nights?") of `WhenSheet` is not in `NightBody`.
- Person avatars have no photo (initials only).
- One-off night view no longer shows `OneOffBody` (name / music / organisers rows, EventStatus / EndCard); the brief asked for it to be replaced. Cancel night remains.
- Night price / no-door switch of `NightCard` is not reachable on this page (Tickets chip goes to the tickets screen).

## Next
Browser walk at 390x844 with prod-shaped data; PR body; W5c owns `r4/`, `StatusSheets`, `EventStatusSheets`, `eventStatus.css`.

tsc run on branch head: 0 errors in p3 files (`tsc -p tsconfig.app.json`; the only errors are missing generated `./+types/*` in `app/routes`, unrelated).
organiser vitest: 521 files passed.

## W5a fix (review r1 BLOCK)
Done: back-to-usual uses NightCard.backToUsualStep (no half-override Undo); unchanged Done saves nothing; failed programme save keeps the sheet open with the failure shown above it; one-off draft fix taps fall back to the old fix screen with the flag on. Tests added in nightBody.flag.test.tsx.
Still not built (not this job): person tags, one-off rows, going row, tiles, price per night.
