# Review: admin editor job 1, website (feat/admin-editor-1), round 1

**PASS** at head `9884fa87941de0bbf3630f6c9c5d26450c3be83c` (diff `origin/main...origin/feat/admin-editor-1`; main was `43473d5b`). No blocking finding.

## Proof run
- `npx vitest run src/modules/organiser/p3`: 465 files passed; 14,107 tests passed, 2 skipped.
- Changed source (except the new files) put back to origin/main, branch tests run: 33 failed, 654 passed. The tests do fail without the change.
- `tsc --noEmit -p tsconfig.app.json`: no error in a file of the branch (26 error lines elsewhere).
- Server rules read on prod (read-only): functions, policies and two edge functions. No command was sent.

## Non-admin gets nothing new: holds
- `effectiveRole` returns the caller's own role unless `admin_is_admin()` said true.
- The server decides again: each status command checks `is_admin()` or membership; `event_view_p5` refuses `admin` from a non-admin; tickets use `_ticket_can_manage_organiser_v1`; refunds use `ticket_refund_authorise_v1`; Stripe connect uses `canManageOrganiser`.
- An admin passes all of these server-side, so the new buttons are not dead ends.

## Status moves: hold
- Each move builds one command and sends it through `saveNow` with `noUndo`.
- Double tap: buttons disable while busy, and `saveNow` drops a second call while one runs.
- No signal: keys are kept for the retry. A server refusal drops them, so the next tap is a new command.
- Reload or Back: the sheet is local state; status is re-read from the server.
- Server accepts what is offered: end from live or paused; live from ended (all 70 ended events pass the publish check today); archived by admin.

## Existing organiser behaviour: no stuck screen
- The night read waits for the admin answer. A failed check ends as "not admin" and the read goes as `organiser`; signed out does not wait.
- Small change: the share link carries no ref code until the admin answer is in (`useP3RefLink.ts`).
- The `paused` prop on `EndSheet` is now real, but organisers only see that link on live events.

## Handover "Left" item 1: no data loss
- Undo of one date's change (`NightChanged.tsx:176`): admin sees the "unreadable" message; nothing is sent. That undo is blocked.
- Cancel reason (`EveryBody.tsx:145,149`): reason is missing or reads as unread. Bring back still works (the button is not disabled on an unread row); a single night then has no Undo.
- All dates (`data/dates.ts:372`): a date there cannot be read by this admin. Reachable from "See dates" in Pause until.
- Skip door (`TicketsV2.tsx:429`): the sheet closes with a load-failed message, so it cannot be edited. The summary also lists no skip-door nights, even if some exist.

## Not blocking, worth a fix
1. Admin on the organiser "Pause or end it" path: a refused Remove no longer opens the Remove blocked sheet (with See buyers). `plainRefusal` turns `series_has_sales ...` into words before `isBlocked` tests for `series_has_sales` (`useEventStatus.tsx`). The reason still shows. This also hits an admin who owns the event.
2. `adminBar.css:14` hides "My events" for every admin, including one who runs the event. "Back to admin" goes to the admin site instead.
3. End shows no booked count, while Stop repeating and Take it off do. The brief did not ask for it on End.
4. Hide everything is not refused by the server when tickets are sold; the sheet shows the booked count and one tap does it. This is what the brief asked.
5. Stop repeating: the server skips curated dates, so "N dates come off" can overstate.
6. Bring it back does not restore the weekly repeat (known; owner decision). The sheet says so.

## Six situations
- [x] Signed out: sign in, back to the same event and night; nothing read (`adminRoute.test.tsx`).
- [x] No signal: "Not saved. Your choices are still here.", sheet stays, same button retries.
- [x] Reload or Back: bar stays; status from the server.
- [x] Second save: server message shown, sheet stays open.
- [x] Account type: admin, owner, manager, none covered by tests and server rules.
- [x] Off or not loaded: no bar and no admin moves until `isAdmin` is true.

## Not verified
- No browser walk, so 320 and 390 wide were not checked here.
- No signed-in admin, no real command, no e2e run.
- Prod build flags (`VITE_ENABLE_ORGANISER_EDITOR_V2` and others) were not checked.
