# Brief: Organiser ticket editor: the new-ticket carry survives the event load-error card and a running save (P398)
Brief-version: 2
Branch: claude/p398-ticket-editor-carry-above-gate
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 260 lines

## Goal
On the organiser ticket editor PAGE (switch `ticketEditorV3`, on for everyone in production), a NEW ticket must never end as two rows. P394 (website#2988) fixed the ticket load-error shell; two cases are left. Logic and tests only: no visible change except a Save button that stays busy while an earlier save is still running. No copy change, no CSS, no new switch. No design work, so no INVENTORY.md step and no coverage count.

## Background (facts read on origin/main c9eb46af9 by the orchestrator; re-check each before you rely on it)
- `TicketEditor` (about line 496) renders `WorkspaceGate` (in `EventPage.tsx`, about lines 390 to 425) around `Loaded`. `Loaded` (about line 500) holds the P394 carry: a `useRef` keyed `series id|ticket id or 'new'` (about lines 514 to 516) with `halfMade`, `savedId`, `savedDraft`, handed to `TicketEditorForm` as `carry` only for a new ticket (about line 559).
- CASE 1. `WorkspaceGate` returns its error card (`p3-event-error`, with `RetryButton`) whenever the workspace query (`org-event-workspace`) `isError`, also when a BACKGROUND refetch fails while data is cached (TanStack Query 5; app defaults in `App.tsx`: refetch on window focus, staleTime 60 s, retry 1). `Loaded` then unmounts and the carry is lost. After Retry, Save writes a SECOND row.
- CASE 2. `busy` (about line 208) and `inFlight` (about line 209) belong to the form. If either error shell replaces the form while a new-ticket save is still running, the form mounted after Retry is not busy and `halfMade` is still empty, so a second Save starts a second `writeTicket`.
- The first save keeps running in the unmounted form: it still writes the carried refs, and on success still calls `draft.clear()`, `refresh()` and `p.onBack(...)` (navigates to the list). Its `setErr` is lost.
- In the real app `AnimatedRoutes` keys its `Routes` by the full pathname for these paths, so leaving the page unmounts `TicketEditor`; an error card does not change the path.
- Review that found this: branch `claude/review-2988-r1`, file `docs/review/2988-r1.md`, findings 1 to 4.

## What main lacks
- the ticket editor page forgets a half-made or already-saved new ticket row when the EVENT load-error card (WorkspaceGate) replaces the page, and a form mounted again during a running new-ticket save allows a second Save; no test drives the real WorkspaceGate -- grep: halfMadeGateRemount

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx
- src/modules/organiser/p3/tickets3/__tests__/halfMadeGateRemount.test.tsx (new)

## What to build
1. TESTS FIRST. Write the new test file (step 4) before the fix and push it. Run it against the UNFIXED editor file: cases (a), (b) and (c) must FAIL there. Paste the failing output lines into the PR body under "Red before the fix".
2. Fix for case 1, in the editor file only. Move the carried object from `Loaded` up into `TicketEditor`, ABOVE `WorkspaceGate`: key it by the route's `seriesId` param and `ticketId` param (`'new'` when absent), a fresh empty object when the key changes (same reset rule as today), and pass it down to `Loaded` as a prop. `Loaded` still gives it to the form ONLY for a new ticket. Do NOT change `WorkspaceGate` or any other file: the error card stays exactly as it is.
3. Fix for case 2, same file. Add two members to `Carry`: `running` (`{ current: Promise<void> | null }`) and `err` (`{ current: string }`).
   - `run`: when a carry is given, refuse to start while `carry.running.current` is set; store the job's promise there for the length of the job and clear it in `finally` (only if it is still that promise).
   - Every error text the form sets is also written to `carry.err.current` when a carry is given (wrap the `setErr` setter once; do not edit each call site by hand).
   - A form that MOUNTS while `carry.running.current` is set starts busy (first paint: Save disabled and `aria-busy`), and when that promise settles it stops being busy and shows `carry.err.current` as its error. Clean up on unmount; no state update on an unmounted form.
   - A form with no carry (existing ticket, every other test) behaves exactly as today. Always call hooks in the same order.
4. New file `halfMadeGateRemount.test.tsx` (jsdom). Copy the set-up of `halfMadeRemount.test.tsx` in the same folder, but do NOT mock `WorkspaceGate`: feed the real one through the `supabase.rpc` mock (`admin_event_workspace_p5` and the home read; take a payload that `parseEventWorkspace` accepts from `eventPage.matrix.test.tsx`). To fail the workspace read: make that rpc return an error, then `invalidateQueries` on the workspace key and wait for `p3-event-error`. Retry = the card's retry button with the rpc working again. Cases:
   a. Half-made row (as P394 case a, but the reads of tickets stay fine): row `new1` made, on-sale throws, close throws; then the workspace refetch fails; error card; Retry; typed name and price are back; close succeeds now; Save. Assert by call order that `closed:new1` ran BEFORE the second upsert.
   b. Saved id: early-bird on, upsert ok, early step refused; workspace refetch fails; Retry; Save. Assert one upsert in total and two early calls, then the list shows.
   c. Running save: the first upsert is a promise the test holds open. Tap Save, then make a read fail so a shell replaces the form (test it once with the ticket shell `tix3-error` and once with the event card), Retry. Assert Save is disabled and `aria-busy`, and that clicking it makes no second upsert. Resolve the held upsert as a success: the list shows, one upsert in total.
   d. Running save that fails: as (c), but the held upsert ends with the row made and the close failing. Assert the form mounted after Retry stops being busy, shows the not-saved text, still holds the typed name and price, one upsert so far; the next Save closes `new1` before it makes another row.
   e. Series half of the key: with a carried saved id on series `s1` New ticket, move the SAME mounted test router to series `s2` New ticket (no remount of the test tree), type, Save: an upsert IS made for `s2`. Prove it turns red when the series part is removed from the key (remove locally, see red, restore) and say so in the PR body.
   f. No carry for an existing ticket: with a carried saved id on New ticket, move the same router to existing ticket `t1`, change the name, Save: the upsert is called with id `t1`.
   If one case cannot be set up, say exactly why under "NOT verified" and still ship the others.
5. `halfMadeRemount.test.tsx` and every other test must stay green unchanged.
6. Run every check that applies and put the per-job table in the PR body: the unit tests of the touched test folder, the whole unit suite, type check, `npm run lint`, `npm run pre-ship`. A red one that is also red on origin/main: report it, do not fix it.

## Rules for this job
- Read this brief with `git fetch origin brief/p398-ticket-editor-carry-above-gate` then `git show FETCH_HEAD:docs/briefs/p398-ticket-editor-carry-above-gate.md`. Never call `gh api`.
- Push the branch early (first commit as soon as the new test file exists), then push again as you go.
- Source files over 2 KB are written with the repo's safe-edit / safe-write scripts (see the project CLAUDE.md); keep CRLF or LF exactly as on main.
- JSX text uses HTML entities, never raw Unicode punctuation.
- Typed input is never lost: after every failure in these tests the typed name and price are still in the boxes.
- No new exports beyond what the tests need (the unused-export check must stay green).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, EventPage.tsx, TicketSheetV2.tsx, useTicketDraft.ts, P3Routes.tsx, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: none, no data shape changes; the failure paths are the six test cases / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: none, no layout change / - Walked: not walked, logic only / - Not verified: the real phone flow with a failing network); the "Red before the fix" lines and the delete-the-key proof are in the PR body; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
