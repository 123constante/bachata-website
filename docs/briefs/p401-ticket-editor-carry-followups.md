# Brief: Organiser ticket editor: carry survives leaving the page mid-save, and a failed carried save always shows its text (P401)
Brief-version: 2
Branch: claude/p401-ticket-editor-carry-followups
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 250 lines

## Goal
P398 (website#2993) keeps a new ticket from ending as two rows across the load-error cards. Three follow-ups are left (review docs/review/2993-r1.md, findings 1, 2, 3, 5, 6, 7, on branch claude/review-2993-r1; read it with git show). Logic and tests only: no copy change, no CSS, no new switch, no design work (so no INVENTORY.md step and no coverage count). Reuse the existing texts such as `T.notSaved`; add no new user-visible words.

## Background (facts read on origin/main 3b915bb90 by the orchestrator; re-check each before you rely on it)
- `TicketEditor` (about line 525) holds the carry in a `useRef` keyed `seriesId|ticketId or 'new'`, ABOVE `WorkspaceGate`. `Carry` (about line 120) = `halfMade`, `savedId`, `savedDraft`, `running`, `err`. `runCarried` (about line 128) holds the save promise in `carry.running`. The form (about lines 225 to 240) starts busy when `carry.running.current` is set and shows `carry.err.current` when that promise settles.
- Leaving the page unmounts `TicketEditor` (the router keys by path), so the ref and the carry are gone: a save still running is forgotten, and a second Save on a reopened New ticket makes a second row.
- The late `p.onBack(...)` of the save (about lines 387 and 398) runs from the unmounted form.

## What main lacks
- the ticket editor forgets a running or half-made new-ticket save when the organiser leaves the page and opens New ticket again, and shows no not-saved text when a carried save failed before the form mounted -- grep: carryStore

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx
- src/modules/organiser/p3/tickets3/__tests__/halfMadeGateRemount.test.tsx

## What to build
1. TESTS FIRST, in the existing file `halfMadeGateRemount.test.tsx` (extend its set-up and helpers; keep cases a to f unchanged). Push them before the fix. Cases g, h, i, j, m must FAIL on the unfixed editor (paste the failing lines in the PR body under "Red before the fix"); k and l must be green already and then turn red under the stated mutation.
   g. Leave mid-save: New ticket on series `s1`, tap Save with the first upsert held open, navigate the same test router to the ticket list (the form unmounts), then to `s1` New ticket again. Assert Save is disabled and `aria-busy`, and clicking it makes no second upsert. Resolve the held upsert as a success: ONE upsert in total, and the reopened form goes back to the list. The old unmounted form must not navigate (assert exactly one navigation to the list).
   h. Leave mid-save, save FAILS: as g, but the held upsert ends with the row made and the close failing. The reopened form stops being busy, shows the not-saved text, keeps the typed name and price (draft); the next Save closes `new1` BEFORE any second upsert.
   i. A carried save fails while a load-error shell is up, Retry afterwards: the form mounted after Retry shows the not-saved text at once (not blank), typed input kept.
   j. A carried save ends on `invalid_sales_window` while the shell is up, Retry: the form shows the not-saved text, not blank.
   m. Early-bird refused (row made, saved id held), organiser leaves and opens New ticket again within 30 minutes, types a different name, Save: an upsert IS made for the typed name (the saved id was dropped); the half-made row logic is unchanged. Must fail on a store that keeps the saved id.
   k. Mutation guard "carry handed to every ticket": an existing ticket mounted while a NEW-ticket carry is running must NOT start busy. Prove it turns red when `carry={isNew ? carry : undefined}` becomes `carry={carry}` (do it locally, see red, restore, say so in the PR body).
   l. Mutation guard for the running guard: two quick taps on Save make one upsert. Prove it turns red when the `p.carry?.running.current` check in `run` is removed (local, see red, restore).
2. Fix for g and h, editor file only. Add a module-level `carryStore` (a `Map` keyed by the same `seriesId|ticketId` key) and use it instead of the `useRef` in `TicketEditor`: a lookup returns the stored carry or makes and stores a fresh one. An entry is DROPPED when its save succeeds (next to `draft.clear()`), and a lookup ignores and replaces an entry that has nothing running and is older than 30 minutes. A lookup that finds an entry made by an EARLIER visit (the page was left since) resets its `savedId` and `savedDraft` to empty and keeps `halfMade`, `running`, `err`, `finished`: a saved id must never make a Save on a reopened page skip writing the typed ticket (critic finding, owner picked this on 2026-12-11). Within one visit (error shells only) the carry is untouched, as today. `Carry` keeps its members plus `finished: { current: { notice?: string } | null }`, set on a successful save. Tests must be able to reset the store between cases; a test can reach a fresh store by using a fresh series id, so export nothing; if an export is truly unavoidable, one named `resetCarryStoreForTests` is the only one allowed.
3. The late navigation. The form that ran the save calls `p.onBack` after success only while it is still mounted (a `mounted` ref set in an effect, false on cleanup). A form that was waiting on `carry.running` (mounted during the save) calls `p.onBack(carry.finished.current.notice)` when the promise settles and `finished` is set, once, only while still mounted. `draft.clear()` and `refresh()` stay in the save job whether or not the form is mounted.
4. Fix for i and j. In the `invalid_sales_window` branch of `save`, also write the not-saved text to the carry with `keepErr` (NOT `setErr`: the live form must keep showing only the date error). The form's first `err` state is `p.carry?.err.current ?? ''` instead of `''`, so a form that mounts after the carried save has ended shows the kept text. Typing clears it as today. Also add the one-line `setBusy(false)` when the mount effect finds nothing to wait on (review finding 1).
5. `halfMadeRemount.test.tsx`, cases a to f of `halfMadeGateRemount.test.tsx`, and every other test must stay green unchanged.
6. Run every check that applies and put the per-job table in the PR body: the unit tests of the touched test folder, the whole unit suite, type check, `npm run lint`, `npm run pre-ship`. A red one that is also red on origin/main: report it, do not fix it.

## Rules for this job
- Read this brief with `git fetch origin brief/p401-ticket-editor-carry-followups` then `git show FETCH_HEAD:docs/briefs/p401-ticket-editor-carry-followups.md`. Never call `gh api`.
- Push the branch early (first commit as soon as the new tests exist), then push again as you go.
- Source files over 2 KB are written with the repo's safe-edit / safe-write scripts (see the project CLAUDE.md); keep CRLF or LF exactly as on main.
- JSX text uses HTML entities, never raw Unicode punctuation.
- Typed input is never lost: after every failure in these tests the typed name and price are still in the boxes.
- No new exports beyond the one allowed in step 2 (the unused-export check must stay green).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, EventPage.tsx, TicketSheetV2.tsx, useTicketDraft.ts, P3Routes.tsx, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: none, no data shape changes; the failure paths are the test cases / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: none, no layout change / - Walked: not walked, logic only / - Not verified: the real phone flow with a failing network); the "Red before the fix" lines and both mutation proofs are in the PR body; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
