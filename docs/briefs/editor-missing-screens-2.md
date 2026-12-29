Brief-version: 2
Branch: claude/editor-missing-screens-2
Lane: careful
Size: 10 files, 800 lines

## Goal
Admin gets two missing screens in the organiser event editor: change an event's type, and open an archived event (look only, restore, copy). Job 2 of 3. Website repo only. One branch from origin/main, one PR. The server part is merged and applied (admin migration 20270328100631).

## What main lacks
- A Type row in the admin-only card -- grep: TypeSheets
- An archived event page for admins (today: a card with "Open the old editor") -- grep: ArchivedAdmin

## Spec = the drawn files (owner said "build this")
Branch origin/feat/editor-missing (head ffd51cc6), folder prototype/editor-missing/. Read with git show; never merge or rebase that branch, and prototype/ never ships.
- screens/type-change/TypeChange.tsx and screens/archived/ArchivedAdmin.tsx move into src/modules/organiser/p3/v2/ unchanged: same markup, classes and words. Only import paths may change; small additions are allowed, a rewrite is not.
- screens/type-change/index.tsx and screens/archived/index.tsx show the wiring and which values each prop takes. Their cases.json lists every state to reproduce.

## Files
- src/modules/organiser/p3/v2/TypeChange.tsx (new), ArchivedAdmin.tsx (new), and small container files beside them for the real data and saves (new)
- src/modules/organiser/p3/v2/AdminOnly.tsx (Type row inside the "Admin only" card)
- src/modules/organiser/p3/screens/EventPage.tsx (archived branch only)
- src/modules/organiser/shared/selfServeApi.ts and selfServeErrors.ts (only if a wrapper or message is missing)
- tests beside them
Do NOT touch: p3/new/** (another window), r4/** and the P3 event routes (job 3 runs at the same time there), courses screens, prototype/, workflows, .env*.

## What to build
1. Type row: admin only, hidden for everyone else; hidden on an event whose dates are all cancelled. EditorV2.tsx needs no change if the row fits in AdminOnly.
2. Repeats to One night: ONE call, collapseToOneDate (the server cancels only today and later, sets the format and clears the rule). No second Save. Coming dates = today or later (Europe/London) and not cancelled; booked = tickets_sold + going + guest_list. The server refuses a past date to keep with kept_date_in_past: map it in selfServeErrors.ts to "Only today or a later date can be kept."
3. One night to Repeats: the existing repeat sheet; type and rule save together in one series.upsert.
4. Festival: refused when the event has more than 1 date, past ones included. Changing to or from Festival uses series.upsert.
5. Archived page, admin: banner, restore, about rows, the real AdminOnly copy card. "Restore as finished" shows only when meta.can_restore of the admin workspace read is true. Restore = series.restore_ended. When the event has a date today, ask first and send today_session = 'ran' or 'not_running'. The done sheet shows the counts the server returns. Remove the "Open the old editor" link. A non-admin keeps exactly today's archived card.
6. Refetch the workspace after each save and show the server's answer. A stale version is refused: keep the choices, offer reload.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- signed out: sign-in screen; no admin row and no archived admin page
- no signal: "Not saved", the chosen date and step are kept, Try again
- reload or back: nothing half-saved; Back from any sheet changes nothing
- second save: button disabled while saving; a retry reuses the same idempotency key
- account type: admin only; organiser and manager see what they see today
- off or not loaded: no switch; loading and error use the standard states; undo = revert

## Tests (each fails if its behaviour breaks)
Collapse called once with the kept occurrence and no follow-up save; restore hidden when can_restore is false; today question sends the right today_session; non-admin sees no Type row and the old archived card; typed choices kept after a failed save.

## Done when
typecheck, lint, check:rpc-typing, check:p3-refusal-reasons and vitest on p3 and shared are green; every state in both cases.json looks like the drawing at 390x844 and nothing spills sideways at 320; PR body lists checks run, what was NOT verified, minutes and redos. One push. Never merge or approve. Stop after opening the PR and report; last commit subject ends with the [worker-done ...] marker.
