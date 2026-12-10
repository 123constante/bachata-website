# Brief: Organiser ticket editor: a half-made new ticket survives the load-error screen (P394)
Brief-version: 2
Branch: claude/p394-ticket-editor-half-made-remount
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 3 files, about 170 lines

## Goal
On the organiser ticket editor PAGE (switch `ticketEditorV3`, on for everyone in production), a failed save of a NEW ticket must never lead to a second ticket row. Today the page forgets the first row when its load-error screen replaces the form. Also add the missing test for the same guard in the ticket SHEET. Logic and tests only: no visible change, no copy change, no CSS, no new switch. No design work, so no INVENTORY.md step and no coverage count.

## Background (facts read on origin/main 6cc941b5e by the orchestrator; re-check each before you rely on it)
- `TicketEditorForm` keeps three refs: `savedId`, `savedDraft` and `halfMade` (about lines 204 to 209). `halfMade` holds a new row that was made but could not be closed after a failed save; the next Save closes it first (about line 320, `closeHalfMade`). `savedId` holds a new row that WAS saved when only the early-bird step was refused (about line 340); the next Save skips `writeTicket` and only retries the early-bird step.
- `fail()` calls `refresh()`, which invalidates every ticket query. If that refetch fails, `Loaded` (same file) returns its error shell (`tix3-error`, Retry button `tix3-retry`, about line 503) INSTEAD of the form. The form unmounts and all three refs are lost. After Retry the form mounts again; the typed text comes back from the stored draft, but the refs are empty, so Save writes a SECOND row and the first one stays open (half-made case) or stays as a duplicate (saved-id case).
- The sheet (`TicketSheetV2`) is not affected by the unmount, but its close-first line (about line 308) has no test.
- website#2984 (P387) added `closeHalfMade`, `halfMadeIdOf` and `HalfMadeTicketError`; read that code first. Review of it: branch `claude/review-2984-r1`, findings 1 and 2.

## What main lacks
- the ticket editor page forgets a half-made or already-saved new ticket row when the load-error screen replaces the form, so Retry then Save makes a second row; no test covers that or the sheet close-first line -- grep: halfMadeRemount

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx
- src/modules/organiser/p3/v2/__tests__/draftTicketSave.test.tsx
- src/modules/organiser/p3/tickets3/__tests__/halfMadeRemount.test.tsx (new)

## What to build
1. TESTS FIRST. Write the new test file and the sheet test (steps 4 and 5) before the fix. Run the new page tests against the UNFIXED editor file: tests (a) and (b) of step 4 must FAIL there. Paste the failing output lines into the PR body under "Red before the fix".
2. The fix, in the editor file only. `Loaded` owns the three values and hands them to the form:
   - In `Loaded`, ABOVE its first early return (hooks order), hold one carried object with three ref-shaped members: `halfMade` (`{ current: string | null }`), `savedId` (`{ current: string | null }`), `savedDraft` (`{ current: boolean }`).
   - The carried object belongs to ONE series and ONE ticket. When the series id or the route's `ticketId` changes, `Loaded` must start with a fresh empty object. Reason: the two editor routes (`tickets/new` and `tickets/:ticketId`) render the same component type in the same place, so React can keep one `Loaded` instance across them; a stale `savedId` would make a later New ticket Save skip `writeTicket` and write nothing.
   - Pass it to `TicketEditorForm` as ONE optional prop (name it `carry`) and ONLY when the ticket is new. An existing ticket gets no carry.
   - In the form, each of the three refs becomes "the carried one if given, else my own ref" (always call `useRef`, then choose: no conditional hook). Every other test renders the form with no `carry`; their behaviour must not change.
   - Change nothing else in the save path. Do NOT keep the form on screen when a refetch fails (that would let an edit save against stale rows): the error shell stays exactly as it is.
3. Keep `closeHalfMade(ref)` as it is; it already takes a ref-shaped object.
4. New file `halfMadeRemount.test.tsx` (jsdom). Render the exported `TicketEditor` through real routes at the new-ticket path, with `WorkspaceGate` mocked the way `ticketList.routes.test.tsx` does it (lines 8 to 30: flag Proxy, the `supabase.from` chain whose `range` feeds the types list, `supabase.rpc` mock) and the tickets API mocked the way `ticketEditor.test.tsx` does it (lines 8 to 23: `upsertTicketType`, `setTicketStatus`, `setEarlyBird`, `fetchManagedTypes`). QueryClient with `retry: false`. Cases:
   a. Half-made row. Live series, new ticket, type a name and price, Save. `upsertTicketType` resolves with id `new1`; `setTicketStatus('new1','on_sale')` throws; `setTicketStatus('new1','closed')` throws; the ticket refetch that `fail()` starts rejects. Expect `tix3-error`. Make the reads work again, tap `tix3-retry`. Expect the typed name back in the form. Let `closed` succeed now, tap Save. Assert, by call order, that `setTicketStatus('new1','closed')` ran BEFORE the second `upsertTicketType` call.
   b. Same as (a) but the close still fails on the second Save: assert `upsertTicketType` was called once in total (nothing new is made) and the not-saved message shows.
   c. Saved id. Turn `ticketEarlyBird` on through the flag Proxy. New ticket with a cheaper early price; `upsertTicketType` succeeds; `setEarlyBird` refuses; the refetch rejects; error shell; Retry; Save. Assert `upsertTicketType` was called once in total and `setEarlyBird` twice. If this cannot be set up, say exactly why under "NOT verified" and still ship (a) and (b).
   d. Reset. After a carried value is set on the new-ticket path, move the SAME mounted router to an existing ticket's path and back to the new-ticket path (no remount of the test tree), type, Save: `upsertTicketType` IS called (the stale carried values are gone). This test must fail if the reset of step 2 is deleted: prove it by deleting the reset locally, see red, restore; say so in the PR body.
   e. An existing ticket never receives a carry: after a failed edit plus Retry, Save still calls `upsertTicketType` for that ticket id.
5. In `draftTicketSave.test.tsx`, next to the P387 block (about line 182; helper `sheet()` about line 63), add one sheet test: the write fails after the row was made AND the close fails; tap Save again; `setTicketStatus('new1','closed')` runs before any second `upsertTicketType`; and when that close fails again there is no second upsert at all. Deleting the sheet's close-first line (about line 308 of the sheet file) must turn this test red: prove it locally, restore the line, say so in the PR body. Do NOT change the sheet file.
6. Run every check that applies and put the per-job table in the PR body: the unit tests of both touched test folders, the whole unit suite, type check, `npm run lint`, `npm run pre-ship`. A red one that is also red on origin/main: report it, do not fix it.

## Rules for this job
- Read this brief with `git fetch origin brief/p394-ticket-editor-half-made-remount` then `git show FETCH_HEAD:docs/briefs/p394-ticket-editor-half-made-remount.md`. Never call `gh api`.
- Push the branch early (first commit as soon as the new test file exists), then push again as you go.
- Source files over 2 KB are written with the repo's safe-edit / safe-write scripts (see the project CLAUDE.md); keep CRLF or LF exactly as on main.
- JSX text uses HTML entities, never raw Unicode punctuation.
- Typed input is never lost: after every failure in these tests the typed name and price are still in the boxes.
- No new exports beyond what the tests need (the unused-export check must stay green).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, TicketSheetV2.tsx, P3Routes.tsx, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: none, no data shape changes; the failure paths are the five test cases / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: none, no visible change / - Walked: not walked, logic only / - Not verified: the real phone flow with a failing network); the "Red before the fix" lines and the two delete-the-line proofs are in the PR body; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
