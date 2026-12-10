# Brief: Organiser ticket save: close the half-made row when a later step throws (P387)
Brief-version: 2
Branch: claude/p387-ticket-half-made-close
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 180 lines

## Goal
When an organiser saves a NEW ticket and a step after the row was made THROWS (network drop, Supabase error), the half-made row must be closed, exactly as it already is when that step is refused. Today the throw loses the new row's id, so the row stays a draft, a retry makes a second row, and draft rows go on sale when the event goes live.
Failure-path fix only. No feature flag, no screen change, no new words on screen (so no INVENTORY.md step: there is nothing to inventory; coverage = the three callers below).

## What main lacks
- a throw after the new ticket row is made loses its id: no error carries createdId -- grep: HalfMadeTicketError
- the three callers cannot read a created id off a thrown error -- grep: halfMadeIdOf
- a failed close of the half-made row is forgotten, so the next Save makes a second row -- grep: closeHalfMade

## Background (checked on origin/main c93254baa)
- `src/modules/organiser/tickets/ticketsApi.ts`: `upsertTicketType`, `setPriceStep`, `removePriceStep`, `setTicketStatus` all `throw error` on a Supabase/network error; they return `{ ok:false, reason }` only for a server refusal.
- `writeTicket` (TicketSheetV2.tsx:71) sets `const createdId = a.type ? undefined : id;` right after the upsert. Every REFUSAL after that line returns `{ ok:false, ..., createdId }`. A THROW after that line escapes with no id.
- The three callers catch the throw and build `{ ok:false, error, wrote:true }` without `createdId`, so their existing "close the half-made row" line never runs:
  - TicketSheetV2.tsx `done` (the `.catch` at about line 278, close line right below it)
  - tickets3/TicketEditor.tsx `save` (the `.catch` at line 320, close line at about 323)
  - v2/useWaysInGuideSave.ts (the `.catch` at line 51, close line at about 54)
- Server (`ticket_type_set_status_v1`): draft to closed is always an allowed transition; closing an already closed row answers `ok:true`. It refuses closed only with `not_found` or `not_owner_or_admin`, both permanent.

## Files
- src/modules/organiser/p3/v2/TicketSheetV2.tsx
- src/modules/organiser/p3/tickets3/TicketEditor.tsx
- src/modules/organiser/p3/v2/useWaysInGuideSave.ts
- src/modules/organiser/p3/v2/__tests__/draftTicketSave.test.tsx
- src/modules/organiser/p3/tickets3/__tests__/errors.matrix.test.tsx

## What to build
1. TicketSheetV2.tsx, next to `writeTicket`, three small exports:
   - `export class HalfMadeTicketError extends Error` with a readonly `createdId: string` and the original error kept as `cause`.
   - `export const halfMadeIdOf = (e: unknown): string | undefined` returns `e.createdId` when `e` is a `HalfMadeTicketError`, else `undefined`.
   - `export const closeHalfMade = async (ref: { current: string | null }): Promise<boolean>`: no id in the ref returns `true`. Else call `setTicketStatus(id, 'closed')`. If the call RESOLVES (ok or refused), clear the ref and return `true` (a refusal is permanent, retrying cannot help). If it THROWS, leave the id in the ref and return `false`.
2. TicketSheetV2.tsx `writeTicket`: wrap everything AFTER the `const createdId = ...` line (the soldPrice step, the moves loop, the `liveNow` check, the `on_sale` call, the final return) in one try/catch. In the catch: `if (createdId) throw new HalfMadeTicketError(createdId, e); throw e;`. Change nothing else: every return value stays byte-for-byte the same, and a throw for an existing ticket (`a.type` set) is rethrown unchanged.
3. The two editors (TicketSheetV2.tsx `done`, TicketEditor.tsx `save`), same change in both:
   - Add `const halfMade = useRef<string | null>(null);` beside `savedId`, with a one-line comment (a new ticket row that could not be closed after a failed save; the next Save closes it first).
   - The `.catch` takes the error and adds `createdId: halfMadeIdOf(e)` to the object it already builds. Keep each caller's own words exactly as they are (TicketEditor: OFFLINE_KEPT when `navigator.onLine === false`, else `T.notSaved`; sheet: `T.notSaved`). Keep `wrote: true`.
   - Replace the existing close line `if (!p.type && out.createdId) { try { await setTicketStatus(out.createdId, 'closed'); } catch { ... } }` with `if (!p.type && out.createdId) { halfMade.current = out.createdId; await closeHalfMade(halfMade); }`. This also covers the refusal path that already carried `createdId`.
   - Close first on the next Save: after ALL the existing validation returns and immediately before the `savedId.current ? ... : await writeTicket(...)` expression, only when `savedId.current` is empty: `if (!(await closeHalfMade(halfMade))) { <show the same not-saved words this caller uses in its catch>; return; }`. In TicketEditor use `fail(...)` with the same OFFLINE_KEPT / T.notSaved choice; in the sheet use `setErr(T.notSaved); p.onFail(T.notSaved);`. Nothing is created while the old row is still open.
   - Typed input: touch no form state and do not clear the draft on any of these paths.
4. useWaysInGuideSave.ts: the `.catch` takes the error and returns `{ ok: false, error: V2.ticketSheet.notSaved, createdId: halfMadeIdOf(e) }`, so its existing close line runs. No ref here (the hook keeps no state; the guide only writes when `ticketCount === 0`).
5. Tests. Copy the existing mock shapes; do not restructure the files.
   - draftTicketSave.test.tsx, `writeTicket` level (new ticket, `seriesLive: true` unless noted):
     a. `h.status` rejects: `writeTicket` rejects with a `HalfMadeTicketError` whose `createdId` is `'new1'`.
     b. `h.setStep` rejects (form with one early bird so a step is written): same.
     c. existing ticket, `h.setStep` rejects: the thrown error is NOT a `HalfMadeTicketError` (it is the original error).
     d. `h.upsert` rejects: the original error, not a `HalfMadeTicketError` (no row id is known).
   - draftTicketSave.test.tsx, sheet level (`sheet(true)`): `h.status` rejects for `'on_sale'` and resolves ok for `'closed'`: `onFail` is called, `h.status` was called with `('new1', 'closed')`, the typed price is still `'12'`.
   - draftTicketSave.test.tsx, guide level (`run('live')`): `h.status` rejects for `'on_sale'`: the result is `{ ok:false, ... }` and `h.status` was called with `('new1', 'closed')`.
   - errors.matrix.test.tsx (TicketEditorForm, `show({ seriesLive: true })`; add `status: vi.fn()` to the hoisted mocks, mock `setTicketStatus` with it, default `mockResolvedValue({ ok: true, reason: null })` in `beforeEach`):
     e. on_sale rejects, closed resolves: the error line shows, `h.status` called with `('new1', 'closed')`, name input still `'Door'`. Save again with on_sale now resolving: `h.upsert` called twice in total and the editor leaves through `onBack`.
     f. on_sale rejects and closed rejects: the error line shows. Save again with closed still rejecting: the error line shows, `h.upsert` called ONCE in total (nothing new was made), name input still `'Door'`.
     g. after f, closed now resolves and on_sale resolves: Save again: `h.status` is called with `('new1', 'closed')` BEFORE the second `h.upsert` call (compare `mock.invocationCallOrder`), `h.upsert` called twice in total.
     h. closed REFUSED (`{ ok:false, reason:'not_found' }`) after an on_sale throw: Save again goes straight to a new upsert (the ref was cleared).

## What can go wrong (test each; this is a save path)
- Throw after create, close works: one closed row, retry makes one fresh row (test e).
- Throw after create, close also fails: retry closes first; still failing means nothing new is made (tests f, g).
- Close refused for good: no endless block on Save (test h).
- Existing-ticket throw: unchanged, the caller's restore branch still runs (test c plus the existing tests).
- Upsert itself throws: no id is known, behaviour unchanged (test d). Known limit, not in this PR: if the server made the row but the answer was lost, the client cannot know its id.
- Known limit, not in this PR: the organiser leaves the editor while the close is still failing; the ref is lost with the screen.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files. Also: `src/modules/organiser/tickets/ticketsApi.ts` (the wrappers keep throwing), any copy file, any CSS, the `restore` helpers, the early-bird (`savedId`) path.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section. This PR changes no screen: in Phone QA write "no visible change (failure path only)" and name the tests that prove each line of "What can go wrong".
