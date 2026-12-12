# New event page, part 2b: wire the status sheets

Repo `123constante/bachata-website`, base `main` (at or after 640d082f1).
Size: 5 files, 400 lines
Design: owner-approved frozen mockup `night-timeline.html`, cases ev-every, ev-one-night, ev-end, ev-end-tonight, ev-pause-ask, ev-remove-ask, ev-remove-sold, ev-cancelall, ev-one-end. Values below are extracted from it.

Read this brief with `git fetch origin brief/ev-shell-w2b && git show FETCH_HEAD:docs/briefs/ev-shell-w2b.md`. Never run `gh api`.

Part 2a (merged) added the sheets in `v2/EventStatusSheets.tsx` (`EndSheet`, `PauseSheet`, `CancelAllSheet`, `RemoveSheet`, `RemoveBlockedSheet`, with exported prop types) and the pure model `v2/eventStatusModel.ts`. This part wires them in. Do not edit those two files.

All paths are under `src/modules/organiser/p3`. Flag `organiserMatchEventPage` (off). Flag off = today's DOM and behaviour exactly. Px only, never rem. Font `'Inter Variable'`. HTML entities in JSX. No new server command.

## First: INVENTORY.md
Before writing code, write `INVENTORY.md` (scratch file, do not commit): every state and option the wiring meets (series status live/paused/ended/draft/archived/rejected, all-nights-cancelled, weekly/one-off/festival/course, night view/every view, owner/manager/contributor, tonight on/off, sold 0/n/loading/failed, each server refusal), from `v2/EveryBody.tsx`, `v2/OneOffBody.tsx`, `v2/EditorV2.tsx`, `data/eventPage.ts`, with file:line and any GAPs. End with a coverage count and paste that count in the PR body.
Prod shapes (series): recurring live 43 / paused 2 / ended 21 / draft 4; one_off live 14 / paused 1 / ended 11 / draft 2 / archived 631; festival live 11; course live 10.

## Files
1. `v2/useEventStatus.tsx` (new): the quiet link, which sheet is open, the commands, where to go after.
2. `v2/EveryBody.tsx`
3. `v2/OneOffBody.tsx`
4. `v2/__tests__/eventStatus.flag.test.tsx` (new)
5. `../shared/selfServeErrors.ts` (that is `src/modules/organiser/shared/`)

## What to build
- Flag on AND series status live (not cancelled, not draft): the `EndCard` is replaced by one quiet link, only for owner/manager. Use `useOrganiserHome()` (`../../events/eventsApi`): any organiser with role owner or manager whose series list has this series id. Contributors (and while loading) see nothing. Every other status keeps `EndCard` unchanged.
  - Weekly, every view: `Not running N any more? End it here.` (N = series name). The weekly night view gets no link.
  - Not weekly: `Pause or end it`.
  - Look: class `evs-quiet` (`v2/eventStatus.css`): full width, min-height 44px, centred, no border or background, colour `#b3261e`, 600, `14px/18.9px`, margin-top 10px.
- Link opens `EndSheet`. Its links open `PauseSheet`, `CancelAllSheet` (weekly only), `RemoveSheet`.
- Commands go through the `saveNow` prop with `noUndo`:
  - Pause: `lifecycleCommand('paused')`.
  - End: the existing end logic (`EveryBody.endDo(last ?? '', answer)`: a later last night only sets the end date, else `series.end_run` with today_session). One-off: `endRunCommand(answer)` with tonight's answer.
  - Cancel all: the existing `EveryBody.cancelEventDo(reason)`, one save. The new sheet asks no reason: send the `cancellation_reasons` label matching `/^no reason$/i` from `useCancelReasons()` (`screens/CancelEventSheet.tsx`). Reasons not loaded or no such label = sold state `failed`, retry refetches. Sold state and count: reuse what `EveryBody` already computes (`soldState`, `soldCount`, `retrySold`).
  - Remove: `removePlan(ws, londonTodayKey(), answer).command` (`data/eventPage.ts`), which is `seriesRemoveCommand`. Never `set_lifecycle` archived. `stays` and `tonight` for the sheet come from `removePlan(ws, today, null)`.
- A server refusal containing `series_has_sales`, or `ending it needs an admin`, swaps to `RemoveBlockedSheet` with `message` = the refusal. Any other error stays on the open sheet (`error`), nothing closes. `busy` disables confirm. A retry must reuse the idempotency key: `useSaveNow`/`useV2Save` keeps it, so do not remount the hook or close the sheet on failure.
  - `saveNow` returns `commandErrorMessage(error)`, which today turns both refusals into the generic words. In `selfServeErrors.ts` add `COMMAND_COPY` entries whose message is the matched text itself (`hit => hit[0]`) for `/series_has_sales\s+(tickets|guest_list|raffle)\s+\d{4}-\d{2}-\d{2}/` and `/permission_denied:.*ending it needs an admin/`, so `refusalKind` and `removeBlocked` still parse them. The raw text must never be shown to a person: only the blocked sheet reads it.
- "See buyers" = `onOpenTickets`.
- After success, invalidate `ORGANISER_HOME_KEY` (`useV2Save` does not), then:
  - Pause, cancel all: navigate to `P3_PATHS.events`.
  - End now: navigate to `P3_PATHS.events` with state `{ p3Finished: seriesId }`.
  - Later last night: stay, close the sheet.
  - Remove: navigate with `{ p3Toast: 'Removed from your events.' }`; when `removePlan(...).stays`, with `{ p3Finished: seriesId }` instead.
  - Navigate before the workspace refetch renders, so `WorkspaceGate` never flashes the archived "finished" pop-up after remove. Test it.

## Tests
Flag off unchanged (EndCard present, no link). Role: owner, manager, contributor. Each status. Each command's payload. Refusal shows the blocked sheet. Other error keeps the sheet open. End stays disabled until tonight is answered. No pop-up flash after remove.

## Done when
CI green. Source files over 2 KB via `scripts/safe-edit.py`, new files via `scripts/safe-write.py`. PR body "Verified on real data" and "Phone QA" blocks filled honestly (flag off).
