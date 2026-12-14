# Extra date follow-up: course passes and programme refusals in the add form

Size: 4 files, 40 lines
Design: docs/design/extra-date (no visual change)

Base: origin/main b56d271fd. Flag `organiserExtraDate`; behaviour with the flag off must not change.

1. `p3/v2/AddDateForm.tsx` (about line 218) offers a night price only for types with `kind` undefined or 'night', but `kind` is never loaded, so course passes are offered and the server refuses the save (`not_night_ticket`). Add `kind` to `TYPE_COLS` and `parseTypeRow` in `src/modules/organiser/tickets/ticketsApi.ts`, and `kind?: string` to `TicketType` in `tickets/ticketModel.ts`. The `ticket_types.kind` column is already read by `fetchTypeKind` in the same file. Check that no other user of `fetchSeriesTypes` changes behaviour.
2. `src/modules/organiser/shared/addDate.ts` line 117: the server sends `invalid_payload: programme_incomplete: ...`, which the regex misses. Make it match that, and also the other programme refusals: `invalid_payload: a programme id ...`, `a date holds at most ...`, `date_time_session_has_people`, `people_remove names ...`. Keep the same line and action. `permission_denied: programme` and `session ` stay matched.
3. Tests: a course type on sale is not offered in the add form (through `parseTypeRow`, so it fails without the fix); each refusal string above maps to that line (the `programme_incomplete` one must fail without the fix).

Do not run anything that writes to the database. Run tsc on the branch before handing over. Write docs/briefs/extra-date-followup.handover.md: what was done, what was not verified.
