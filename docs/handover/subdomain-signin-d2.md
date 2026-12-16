# Subdomain sign-in D slice 2 handover
Done: guestNoteHint in myTicketsModel.ts; TicketsBlock uses useSignedInHint (hint note without link; else old note + signInHref); ticketsHintNote.test.tsx (6 tests green, ticketWhere matrix still green).
tsc: 0 errors. Not verified: 390x844 browser walk, prod data survey, CI per job.

TAP TABLE
| button | destination | prototype/OLD |
|---|---|---|
| Sign in (guest, no hint) | /auth?mode=signin&returnTo=<event url> on subdomain; today's href on www/flag off | OLD |
| (hint note) | no link | prototype |
