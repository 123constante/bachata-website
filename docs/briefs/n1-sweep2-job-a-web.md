# Brief: N+1 sweep 2, job A part 2: Website calls the batch functions
Brief-version: 2
Branch: claude/n1s2-web-batch
Lane: careful, Opus. Repo 123constante/Website. One PR.
Size: 15 files, 1500 lines
Design: none (data loading and saving only, no visible screen change)

## Goal
The website sends one batch call where it now sends one request per item. The database functions are live in production (admin PR 3705, migrations 20270327160252 to 160254).

## What main lacks
- extends: a batch call in place of the per-item requests. -- src/modules/organiser/p3/v2/forwardTeachers.ts
- extends: a batch call in place of the per-item requests. -- src/modules/organiser/p3/v2/EveryBody.tsx
- extends: a batch call in place of the per-item requests. -- src/modules/dancer-app/screens/nights/NightsScreen.tsx
- extends: a batch call in place of the per-item requests. -- src/modules/organiser/p3/new/useCreateSave.ts
- extends: a batch call in place of the per-item requests. -- src/modules/organiser/dates/peoplePicker.ts
- extends: a batch call in place of the per-item requests. -- src/modules/tickets/pickerPromo.ts
- extends: a batch call in place of the per-item requests. -- src/modules/organiser/p3/v2/PriceSheet.tsx
- extends: a batch call in place of the per-item requests. -- src/modules/organiser/p3/v2/TicketsV2.tsx
- extends: a batch call in place of the per-item requests. -- src/modules/organiser/p3/tickets/TicketsEntry.tsx
- extends: a batch call in place of the per-item requests. -- src/modules/dancer-app/screens/nights/heldRatings.ts
- extends: a batch call in place of the per-item requests. -- app/routes/sitemap.tsx
- extends: a batch call in place of the per-item requests. -- src/modules/dancer-app/shell/DancerBell.tsx
- extends: a batch call in place of the per-item requests. -- src/modules/dancer-app/screens/home/RateNudge.tsx

## Files
- src/modules/organiser/p3/v2/forwardTeachers.ts
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/dancer-app/screens/nights/NightsScreen.tsx
- src/modules/organiser/p3/new/useCreateSave.ts
- src/modules/organiser/dates/peoplePicker.ts
- src/modules/tickets/pickerPromo.ts
- src/modules/organiser/p3/v2/PriceSheet.tsx
- src/modules/organiser/p3/v2/TicketsV2.tsx
- src/modules/organiser/p3/tickets/TicketsEntry.tsx
- src/modules/dancer-app/screens/nights/heldRatings.ts
- app/routes/sitemap.tsx
- src/modules/dancer-app/shell/DancerBell.tsx
- src/modules/dancer-app/screens/home/RateNudge.tsx
- their tests, the Supabase types file and the save helpers they call

Branch from origin/main at or after 8af246521. Organiser raffle screens are out of scope.

## Rules
- Repos: Bachata-Calendar admin (database migrations, admin app, edge functions) and Website. Separate PR per repo; the migration PR comes first.
- Confirm every item against current code before changing it. Line numbers are from admin 609ea3fda and website a0d32adbd. Report each skipped item with the reason.
- An N+1 fix means a fixed number of requests or statements however many items there are. Same results, same access rules, same error behaviour as before.
- A new or changed function needs its own GRANT and REVOKE (REVOKE from anon by name). New migrations only; never edit an applied one.
- A save that becomes one batch call must be safe to send twice, must keep the typed input on any error, and must say which items failed. List what can go wrong and test each.
- For every screen or save changed, state what happens when: signed out; no signal; reload or back; second save; other account type; feature off or not loaded.
- No visible change to any screen. No new switch.
- Add a test that counts the requests or statements and fails on the old code.
- Run the tests and the checks CI fails most before the last push. Never merge, approve or apply a migration. Stop after the push and report: fixed, skipped and why.


## Traps found in review (handle each)
- Rules checked at commit (for example trg_occurrence_no_future_on_ended_v1) fail the whole batch call with one error and no item list. Show that error and keep the typed input.
- Today runPlan (organiser/p3/v2/editorModel.ts) stops at the first refusal; the batch tries every item. Use all-or-nothing and report the first refused item in today's words.
- For extra dates on one series send expected_version on the first envelope only.
- Lists over a cap must be split.
- Items 32 and 33: no new function; series_my_levels_p5_v1 already answers up to 200 series in one call.

## The new functions
**Reads** (3, 6, 13) answer an array in the order asked: `{<item keys>, ok: true, data}` or `{<item keys>, ok: false, error: {code, message, details, hint}}`. `data` is exactly what the single function returns. In a read, `ok` means only "did not raise"; a refusal the function returns, such as a promo `reason`, is inside `data`.

| Function | Item keys | Cap |
|---|---|---|
| `series_level_summaries_batch_v1` | `id` | 200 |
| `ticket_promo_preview_batch_v1` | send and get back `ticket_type, quantity, occurrence_id` | 20 |
| `get_public_teachers_lists_batch_v1` | `city_slug` | 100 |

**Saves** answer `{ok, undone, results}`. `ok`: every item passed. `undone`: the whole batch was rolled back. `results`: one `{<item keys>, ok, saved, data or error}` per item, in the order asked. Show an item as saved only when `saved` is true. An item that was fine but rolled back is `ok: true, saved: false`.

| Function | Send | Item keys back | Cap |
|---|---|---|---|
| `organiser_set_occurrence_programmes_batch_v1` | `[{occurrence_id, version, sessions}]` | `occurrence_id` | 60 |
| `organiser_date_commands_batch_v1` | the envelopes sent today, `occurrence.cancel` or `series.add_date` only | `target_id, idempotency_key` | 100 |
| `ticket_night_prices_set_batch_v1` | `[{ticket_type_id, price_pence}]`, null = usual price | `ticket_type_id` | 50 |
| `ticket_types_set_status_batch_v1` | ids and one status; pass `false` for "Put on sale" | `id` | 50 |
| `rate_series_levels_batch_v1` | `[{series_id, level}]`; each stands alone | `series_id` | 100 |

- Over a cap is error `22023`; split the list.
- Date commands: keep each `idempotency_key` for a retry. Each needs its own key. For extra dates on one series, send `expected_version` on the first only, because each date raises the version.
- Programmes: a retry after a lost answer reports `version_conflict` on every night, as one night does today. Reload to see what was saved.


## Items (14)

### 0 [web] src/modules/organiser/p3/v2/forwardTeachers.ts:86
- Found: 'This and later nights' teacher change builds one programme step per later night; SaveBar.run/runHeld/runPlan (editorModel.ts:145) then awaits one organiser_set_occurrence_programme_v1 each.
- Suggested fix: One batch RPC taking [{occurrence_id, version, sessions}]. The reads are already batched.
- Size in prod: future nights per multi-night series: max 53, avg 34 (59 series)

### 1 [web] src/modules/organiser/p3/v2/EveryBody.tsx:274
- Found: Cancel event sends one occurrence.cancel per coming night, sequentially through saveNow/runPlan, so one occurrence_command_p5 call each. It can stop part-way at the daily change cap.
- Suggested fix: One set-based RPC to cancel many dates (ids, versions, reason) in one transaction.
- Size in prod: max 53, avg 34 scheduled future nights per multi-night series

### 2 [web] src/modules/organiser/p3/v2/EveryBody.tsx:332
- Found: Bring back events (the ticked dates) and make live again (line 323, every cancelled night) send one occurrence uncancel command per night. Undo sends N more.
- Suggested fix: Same bulk date-status RPC, with uncancel and a per-id reason for undo.
- Size in prod: max 36, avg 7.9 cancelled future nights (8 series)

### 3 [web] src/modules/dancer-app/screens/nights/NightsScreen.tsx:109
- Found: Each past-night row (first per series) mounts LevelVote, whose hook useSeriesLevelRating fires its own series_level_summary_p5_v1. No batch loader.
- Suggested fix: Use batchLoader with a batch summary RPC. series_my_levels_p5_v1 already returns my_level for up to 200 ids.
- Size in prod: distinct past series per dancer: max 7, avg 1.26 (31 dancers); grows with use

### 4 [web] src/modules/organiser/p3/new/useCreateSave.ts:455
- Found: Create event with picked dates: savePlan (model.ts:395) adds one add_date step per extra date and this loop awaits one runSeriesCommand for each.
- Suggested fix: One series command that adds a list of dates, or carry the dates in the create payload.
- Size in prod: code cap 30; prod so far max 1 hand-added date per series (2 series)

### 5 [web] src/modules/organiser/dates/peoplePicker.ts:87
- Found: Browse-all picker reads everyone with a role in sequential pages of 20 (up to 10 awaited RPCs) before showing the list.
- Suggested fix: Read the list in one call with a larger limit (raise the RPC cap if needed).
- Size in prod: 41 active DJs = 3 sequential calls; browse is used for DJs only, not the 132 teachers

### 6 [web] src/modules/tickets/pickerPromo.ts:36
- Found: Promo code check calls ticket_promo_preview_v2 once per ticket line in the basket, in parallel, and again after each basket change (400 ms debounce).
- Suggested fix: Basket preview RPC taking a list of {ticket_type, quantity}.
- Size in prod: up to 12 types per event, but all 55 orders with lines have 1 line

### 7 [web] src/modules/organiser/p3/v2/PriceSheet.tsx:329
- Found: Night price save awaits one ticket_night_price_set_v1 per changed ticket type; failure rollback (line 333) and undo repeat it per ticket.
- Suggested fix: One RPC setting many ticket prices for a night atomically; this also removes the client rollback.
- Size in prod: max 12 types per event; 0 night prices stored yet

### 8 [web] src/modules/organiser/p3/v2/TicketsV2.tsx:285
- Found: Switching how people pay awaits one status write per ticket type (pause/reopen); rollback (275) and undo (305) loop again.
- Suggested fix: Bulk status RPC taking an array of ticket type ids and the new status.
- Size in prod: max 12, avg 3.6 open ticket types per event (10 events)

### 9 [web] src/modules/organiser/p3/tickets/TicketsEntry.tsx:315
- Found: Put on sale fires one status write per paid draft ticket type (forEach void move).
- Suggested fix: Same bulk ticket status RPC.
- Size in prod: max 12, avg 3.6 types per event (draft, on sale and paused together)

### 12 [web] src/modules/dancer-app/screens/nights/heldRatings.ts:116
- Found: Replaying held ratings does one auth.getSession, one rate_series_level_p5_v1 and one summary invalidation per stored entry, sequentially.
- Suggested fix: Batch rate RPC taking [{series_id, level}]; the session check then runs once.
- Size in prod: device storage, not measurable; RateList can hold every event rated before the profile is finished

### 13 [web] app/routes/sitemap.tsx:188
- Found: Sitemap calls get_public_teachers_list_v1 once per switched-on city. If one read fails, all teacher links are dropped.
- Suggested fix: One RPC taking an array of city slugs, before more cities are switched on.
- Size in prod: 2 active of 320 cities = 3 calls per sitemap build

### 32 [web] src/modules/dancer-app/shell/DancerBell.tsx:28
- Found: RateProbe recursively renders itself; each step calls useSeriesLevelRating for the next candidate, a one-by-one waterfall of series_level_summary_p5_v1 until an unrated series is found.
- Suggested fix: Ask series_my_levels_p5_v1 (takes up to 200 ids, already used by RateList) once for all candidates, then pick the first unrated.
- Size in prod: finder's count: max 5 series in the last 7 days, most users 0 or 1 (not re-run)

### 33 [web] src/modules/dancer-app/screens/home/RateNudge.tsx:25
- Found: Candidate recursively renders the next Candidate; each runs useSeriesLevelRating, so rated series cost one sequential series_level_summary_p5_v1 request each.
- Suggested fix: Same single series_my_levels_p5_v1 read for all candidates, shared with DancerBell; render only the first unrated night.
- Size in prod: finder's count: max 5 series in the last 7 days, most users 0 or 1 (not re-run)

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: same refusal as today; no new anon access.
- No signal: typed input and selection stay; same error as today; nothing shown as saved.
- Reload or Back: what was saved shows; nothing half-saved goes unreported.
- Second save: a batch call sent twice changes nothing extra.
- Account type: same access rules as the single-item call, checked per item.
- Off or not loaded: no switch; if the new function is missing the screen shows its normal error.

