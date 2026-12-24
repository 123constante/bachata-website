# Draft editor follow-ups (class end time optional, P656)

Branch `claude/draft-followups`. Brief: `docs/briefs/BRIEF-draft-followups.md` on `brief/draft-followups`.

## Done
1. **No end time.** A class or party saved to the EVENT may have no end (`endOptional` on `SessionSheetV2`, passed by `NightBody`). It is sent as `end_time: null`, reopens empty and reads "till late". Start stays required. Any stored class with no end can be renamed on every screen while its times are untouched.
2. **P656a room.** A date-only class that moves to the event keeps its room. The programme reader has no room, so `NightBody` reads it from `event_view_p5` (`added_sessions`). If that read fails nothing is sent and the typed text stays.
3. **P656b.** A one-off draft shows a class as its date stores it (changed or skipped). An edit to such a class, or bringing it back, is saved to the date.

## Needs the server (admin repo)
- **One date still needs an end time.** `organiser_set_occurrence_programme_v1` raises `needs both start_time and end_time` whenever times change; it does not read `organiser_new_rules_on_v1()`. The brief says the server accepts it: true for `series.set_program` and the go-live check only. So a single date of a weekly event, and any LIVE one-off, still asks for an end.
- **P656a invite is still lost.** `class_teacher_invites_p5.added_session_id` is `ON DELETE CASCADE`, so taking the class off the date deletes its pending invite, and no RPC moves an invite to a programme item. A new invite would have a new link; the one already sent would stop working. Fix: a server move that sets `program_item_id` on the invite before the class leaves the date.

## Outside the brief's files (not changed)
- **Every tab** still asks for an end: `EveryBody.tsx` must pass `endOptional`, and `validateTree` (shared `timesProblem`, `programmeSeriesModel.ts`) must allow a blank end when there is a start.
- `EveryBody.tsx` description facts print `20:00-` for a class with no end.
- `AddDateForm.tsx` shows "No time yet" for a class with a start and no end.
- The new-event flow (`CreateFlow`, `SheetSession`, `new/model.ts`) still asks for an end.

## Known edge
A one-off draft class whose event copy has no start but whose date has one is saved to the event. If a different time is typed there, the date's old time still shows until a second save, which goes to the date. No such row exists on prod today.

## State
- tsc run on the pushed code (last commit adds docs only): 0 errors in branch files.
- Tests, lint and walk results: see the PR body below.
- **PR NOT OPENED.** `gh pr create` needs GraphQL, which this session refuses, and the task forbids `gh api`. Open it from
  https://github.com/123constante/bachata-website/pull/new/claude/draft-followups with the text in `docs/handover/draft-followups-pr-body.md`.
- CI checks and the Vercel preview: not seen.
