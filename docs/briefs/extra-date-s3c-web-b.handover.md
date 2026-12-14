# Handover: extra date S3c web-b

Done: price sheet (door + online), session time edit, N1, N2, tests. Left: browser walk at 390x844, owner_add_date_v1 live check, PR could not be opened (gh refused). tsc run on HEAD: 0 errors in branch files.
Time note: set_time carries only the date's first start and last end; a middle-session edit that leaves both unchanged sends nothing.

PR body to paste:

## Verified on real data
- Shapes surveyed: none read from prod this run (no data read needed: the form reads the workspace it is given). Shapes covered in tests: usual door price set / none / not owner-shaped (read only); 0, 1, 2 paid online tickets; no money (Stripe not connected); sessions untouched / moved / moved back; all 8 server refusal words; replay.
- Checks run: vitest addDate* + oneOff (98 pass); tsc -p tsconfig.app.json 0 errors in organiser files; check:mojibake clean; eslint 0 errors on touched files; N1 and N2 tests fail on the unfixed code.
- NOT verified: owner_add_date_v1 against the live server; the Vercel preview; full lint chain and pre-ship.
## Phone QA
- Sizes checked: 390x844 NOT walked in a browser this run.
- Walked: nothing in a browser; sheet reuses the existing V2Sheet look.
- Not verified: the layout of the Price sheet and the session buttons on a phone. Design specs 03-price-change and 04-price-sheet are not on any pushed branch, so the sheet copies the existing night price sheet, not the spec.

## Fix round 1 (dt_dac28d1ba3c8): STOPPED, no code changed

Blocked on B1/B2. The brief says to send `buildPayload` (full wire sessions) as `occurrence.set_session_delta` in `p_date_commands`. On prod (read-only SELECT of function definitions, 2026-12-14) that is not what the command takes:
- `_cmd_occurrence_set_session_delta_p5` requires `p_payload` to be a JSON ARRAY OF DELTAS: `{kind:'override', program_item_id, patch:{...}}`, `{kind:'added', session:{...}}`, plus remove_added / clear_override kinds. Anything else raises `invalid_payload: SessionDeltaPayload must be an array`.
- `owner_add_date_v1` only whitelists the kind and forwards `payload` to `occurrence_command_p5` unchanged; it does no conversion.
- The conversion from wire sessions (what `buildPayload` makes) to deltas is done INSIDE `organiser_set_occurrence_programme_v1`, which needs an existing occurrence, so it cannot be used before the date exists.
- No client code in this repo builds a delta array (grep `set_session_delta` in src: types only).
So the review's note ("already accepts it, no workaround needed") is true of the kind whitelist but not the payload shape. Sending `buildPayload` output would be refused for any session edit and would fail the whole add.

Needed from owner: either (a) a brief that names the delta shapes (patch keys, people_added/modified/removed, how a per-date removed session is sent) and a client builder, tested against a staging write; or (b) an admin change so owner_add_date_v1 accepts `occurrence.set_programme` with wire sessions. I did not guess a payload: the connector is read-only so it cannot be checked.
B3, price sheet restyle and small fixes (N-a..N-f) were not started, so nothing partial is on the branch.

Verified: read the brief, review 3168-r1, NightBody/programmeModel/addDate code; read prod function definitions (SELECT only).
Not verified / not done: everything in the brief's change list; tsc not run (no code changed).

## Fix round 2 (dt_f17f253a698a)

### INVENTORY (price sheet and time editor)
Price sheet (mockup frame 04), fields/states: title "Price", Close, door field (label, readOnly+reason when passes not owner-shaped), one online field per paid night ticket (label per type when more than one), "For <date> only.", Done, "Back to the usual price" (only when changed), error line per field. Sources: AddDatePriceSheet.tsx (all), AddDateForm.tsx:savePrice/priceBack, admin NightPriceSheet (other repo, not re-read this round), public page shows door price from passes[0] (doorPriceOf, payMode.ts). GAP: admin/public app not read again this round; counts below are for this repo's files only.
Time editor: SessionSheetV2 (title, times, levels, line-up, remove, type locked for a stored session) opened per series session; Remove now works (hidden for this date, sent as removed), disabled with the sheet's own reason when one is left.
Coverage: 14 of 14 items in the files above covered by tests (addDatePriceTimes.test.tsx); 0 items checked against admin/public source.

### Done
- B1+B2: sessions go as ONE `occurrence.set_programme {sessions: buildPayload(rows)}` with the complete set; rows are the series sessions as drafts (original = {series_item_id,type,title,start_time,end_time,ends_next_day,level_keys,removed:false}). set_time shortcut removed. Untouched sends nothing; "Back to the usual times" clears all. Server side (admin branch claude/extra-date-s3c-db2) NOT checked; RPC mocked.
- B3: time editor goes through openSheet/sheetOpen/closeSheet; popstate closes only the editor.
- Price sheet rebuilt to the mockup (own markup, .adp-* in addDate.css, px only), summary shows door AND online, online fields only when kind is undefined or 'night', plain sentences for night_cancelled, command_failed and envelope invalid_payload, &pound; entities.
- Tests written first, run against 3e20a8c34 code: 13 failed, then 103 pass in addDate* tests.

### Reports
- TYPE_COLS (tickets/ticketsApi.ts:157) has no `kind` and is outside my files, so TicketType never carries kind; the filter is `kind === undefined || 'night'`, i.e. today it filters nothing. Add `kind` to TYPE_COLS/TicketType in another job to make N-a real.
- Sheet edits the server may refuse on an existing session (type is locked by the sheet already; people/levels/title unknown): not disabled, could not verify the server rule.
- Brief's file path `p3/shared/addDate.ts` is really `organiser/shared/addDate.ts`; `organiser/shared/__tests__/addDate.test.ts` was updated for the new args.

### Verified / Not verified
Verified: vitest addDate* (103 pass), mojibake check, tsc run on this head: 0 errors in organiser files (other repo-wide errors are missing generated route types).
Not verified: 390x844 browser walk, real-data shape survey, pre-ship/lint chain, live RPC, server acceptance of set_programme.

## Fix 3 (dt_65b3cb0b4974)
- R2-B1: `baseRow` builds `original.start_time/end_time` as `start || null` / `end || null`. An untimed series session is now sent with null times when any session is edited. Draft row `start`/`end` unchanged. Test written first, failed on 6093c6d.
- N2: `addDateProblem` maps `invalid_payload: session ...`, `programme_incomplete`, `permission_denied: programme ...` to action 'add' with the "can't be saved. Tap Back to the usual times" line. One test per code.
- Report: a session with only ONE stored time is sent exactly as stored (e.g. start "22:00", end null). Per the R2 review the server refuses that pair (`needs both start_time and end_time`), so such an add fails with the new N2 line until Back to the usual times. No time was invented. SessionSheetV2 validation not checked.
- Verified: vitest src/modules/organiser (551 files pass). Not verified: browser walk, live RPC, pre-ship.
