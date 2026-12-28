GOAL: an admin opens any event in the organiser editor, and every control this job touches really saves. No status action may answer "Not saved".

Brief-version: 2

## What main lacks
- An admin bar and status sheet inside the organiser editor for admins -- grep: AdminBar
- An admin is treated as owner by every money and edit control -- grep: effectiveRole

JOB 1 OF 3, WEBSITE PART: admin way in, admin bar, status moves. The admin-repo PR (branch feat/admin-editor-1 in bachata-admin) merges first.

Size: 14 files, 900 lines
Design: owner approved 2026-12-28; drawn screens are commit 1165d4c8b on branch feat/admin-editor (frozen; read it, never push to it). Build from that code, not from this description.

BRANCH: feat/admin-editor-1, started from origin/main. One PR. No switch (owner rule: saves ship without one).

## Deliverables
1. effectiveRole(viewer, orgRole) returns owner when the viewer is admin (useIsAdmin). Use it in SoldSheet, TicketsEntry, StripeStrip (payouts), OrgSheet (edit rights). The owner said admin may do every money action: admin sees refund buttons exactly as an owner does, no extra confirm.
2. NightBody.tsx (about line 115): event_view_p5 p_viewer is 'admin' for admins, 'organiser' for members.
3. Route guard: admin with an event id goes to the editor, never Home, Events, Get paid or You. Archived event: "This event has finished" with a link to the old editor. Signed out: sign in, then back to the same address. Non-member non-admin: "not yours", no data loaded. Read what happens today for signed out and non-member, keep it, test it.
4. useP3RefLink: admin gets the plain URL, no ref code.
5. AdminBar: copy markup and CSS from prototype/admin-editor/screens/admin-editor/AdminBar.tsx and its css at 1165d4c8b into src/; never import the prototype folder. Words from the organiser list; "Back to admin" goes to /admin; the status pill opens the status sheet.
6. EventShell.tsx, EventStatusSheets.tsx, useEventStatus.tsx: take the drawn changes from 1165d4c8b (apply the diff onto origin/main). EditorV2.tsx: origin/main plus only the AdminBar mount.
7. One status sheet. Each move calls its real command once through saveNow with noUndo, using the existing Website wrapper. Add no new command.

   Move "Put it live": series.set_lifecycle to='live'. No typed field. A refusal shows the server message in plain words and the sheet stays open. Trace which layer refuses an admin putting a not-ready draft live and write it in the PR.
   Move "Pause": series.set_lifecycle to='paused'.
   Move "End": series.end_run.
   Move "Stop repeating": series.stop_repeating with payload { keep_occurrence_ids } only (stopRepeatingCommand, src/modules/organiser/events/eventModel.ts). Show the booked-night count first. The server takes no reason: remove the reason box. In TypeTools.tsx make onStop REQUIRED in StopRepeatSheet, delete its "Not saved" fallback, pass a real onStop from useEventStatus.tsx. Before showing this row, check read-only that migration 20270328100022 is applied on prod; if you cannot check, say so in the PR.
   Move "Take it off": "Keep past nights" = series.remove (booked count first, refusal shown). "Hide everything" = series.set_lifecycle to='archived'.
   Move "Bring back from ended": series.set_lifecycle to='live'.
   On "End" and "Keep past nights": when tonightDate(ws, today) is not null, first ask the tonight question (ran / not running) and send it as today_session through endRunCommand / seriesRemoveCommand (eventModel.ts, seriesCommands.ts). Otherwise send an empty payload.

8. TypeTools.tsx on your branch holds ONLY StopRepeatSheet (no KindSheet, no ClassCountSheet, no "Not saved" stub). Nothing may open change-kind or class-count. Add a test that fails if a rendered control in this job answers "Not saved" for want of a save.

Do not take any other drawn file. DatesSheet, DateTools, WhenIsItSheet, whenModel.ts, datesSheet.css, whenIsIt.css, RaffleSheet, RaffleParts, EveryBody, OneOffBody and MusicSheet stay exactly as origin/main (jobs 2 and 3 take them later).

## Files
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/EventShell.tsx
- src/modules/organiser/p3/v2/EventStatusSheets.tsx
- src/modules/organiser/p3/v2/useEventStatus.tsx
- src/modules/organiser/p3/v2/TypeTools.tsx
- NightBody, SoldSheet, TicketsEntry, StripeStrip, OrgSheet, useP3RefLink, the p3 route guard, the new AdminBar and its CSS (find by name)

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign in, then back on the same event.
- No signal: "Not saved. Your choices are still here." plus retry.
- Reload or Back: admin bar stays; state comes from the server.
- Second save: the server message is shown; nothing typed is lost.
- Account type: admin, owner, manager and none each tested.
- Off or not loaded: the action is hidden, never shown.

FAILURES: a refused save shows the server message in plain words and keeps the sheet open; no permission = action hidden.

TESTS (each must fail if its behaviour breaks): effectiveRole for admin, owner, manager, none; NightBody passes 'admin' for admin and 'organiser' for members; route guard for admin with and without id, archived, signed out, non-member; useP3RefLink no ref for admin; each status move calls its real command once; refused readiness keeps the sheet open with the message.

NOT TOUCH: festival screens, prototype/ (never ships), any switch.

PRE-PUSH: typecheck, lint, unit tests for touched folders; nothing spills sideways at 320 wide. Record minutes and redos in the PR body.

Stop after the push and report.
