# Extra date follow-up: handover

Done:
- `ticketsApi.ts`: `kind` added to `TYPE_COLS` and read in `parseTypeRow`; `ticketModel.ts`: `kind?: string` on `TicketType`. Course passes are no longer offered a night price in the add form.
- `addDate.ts`: the programme-refusal line now also matches `invalid_payload: programme_incomplete`, `invalid_payload: a programme id`, `invalid_payload: a date holds at most`, `date_time_session_has_people`, `people_remove names`. `permission_denied: programme` and `invalid_payload: session ` still match.
- Tests: `tickets/__tests__/typeKind.test.ts`, and a new table in `shared/__tests__/addDate.test.ts`.
- Other user of `fetchSeriesTypes` (`p3/tickets/data.ts`): only gains an optional field; no behaviour change.

Verified: vitest on tickets, shared/addDate and p3/v2 (119 files, 2929 tests) pass. tsc --noEmit: 0 errors.

Not verified: no browser walk at 390x844, no real-data shape survey, no full CI chain, `/code-review` not run, no PR opened (no gh access in this run). No database writes made.
