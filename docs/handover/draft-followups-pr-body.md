## Summary
- **End time is optional** for a class or party saved to the event (drafts). It is sent as null, reopens empty and reads "till late". A start is still required, and an end equal to or before the start is still refused.
- **P656a:** a date-only class that moves to the event keeps its room. The room is read from `event_view_p5`, because the programme reader leaves it out. If it cannot be read, nothing is sent and the typed text stays.
- **P656b:** a one-off draft shows what its date stores (changed or skipped classes). Edits to those go to the date, and a skipped class can be brought back.

No layout change, no switch, no migration.

## Not solved here: needs the server
- **One date still needs an end.** `organiser_set_occurrence_programme_v1` raises `needs both start_time and end_time`; it does not read the new-rules switch. A single date of a weekly event and a live one-off therefore still ask for an end.
- **The pending teacher invite is still lost** when a date-only class moves to the event. `class_teacher_invites_p5.added_session_id` cascades on delete and no RPC moves an invite; a new invite would break the link already sent.

## Found outside the brief's files (not changed)
- The Every tab still asks for an end (`EveryBody.tsx`, and the shared `timesProblem` that `validateTree` uses).
- `EveryBody.tsx` description facts print `20:00-` with no end. `AddDateForm.tsx` shows "No time yet" for a class with only a start. The new-event flow still asks for an end.

## Tests
New tests in `draftPutLive.test.tsx` and `session.test.tsx`; 8 fail on the old code. `draftPutLive.test.tsx` gained a Supabase client mock because the move now reads the room. No existing assertion was changed.

Handover: `docs/handover/draft-followups.md`

## Verified on real data
- Shapes surveyed: read-only counts on prod. Event classes: 548 with start and end (128 with a room), 236 with no times, 1 with a start and no end. Date-only classes: 64 with both times (19 with a room), 1 with no times. No one-off draft has a date override and no date-only class has an open invite today, so P656b and the invite case are tested on mocked rows only. Prod function bodies read: both programme writers, both readers, go-live check, class invite RPCs.
- Checks run: full unit run: 42819 passed, 17 failed, all in 5 files outside this change (4 live-contract files and integrityCouldNotRun); re-run side by side with main, those files fail the same way on both; tsc 0 errors; knip, mojibake and dancer-area-isolation pass; lint chain: 7 of 40 links red, the same 7 with the same output on main (no-social-word, architecture, rpc-typing, years-dancing-formatter and its self-test, wallclock-brand, journey-grid); browser walk with a mocked API.
- NOT verified: a real signed-in save against prod; the public event page in a browser with a class that has no end (its schedule code was read and guards a null end).

## Phone QA
- Sizes checked: 390x844 (full walk), 320x640 (class sheet, nothing spills sideways)
- Walked: one-off draft with a skipped class and a date-only party: clear the end, save, reload, reopen (still empty), save untouched (nothing sent), move the party to the event (room sent)
- Not verified: a real phone; the Vercel preview

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDBoG2bCz3SpmebKpE
