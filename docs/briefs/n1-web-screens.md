# n+1 job D: website repo, screens read in batches

Brief-version: 2

## What main lacks
- screens that call the batch functions. -- grep: event_view_batch_p5
- one unread read for all open party chats. -- grep: get_party_chat_unread_batch_v1

Owner asked to find and fix every n+1 query and chose "Build this: Pro". Nothing anyone sees changes: same data, same words, same errors, fewer round trips. The database functions are already live in prod (admin repo, supabase/migrations/20270327160231_organiser_batch_reads_v1.sql; read it for signatures, grants and caps). One PR, push once, run your own targeted tests plus typecheck and lint before that push, no follow-up PR for your own mistakes. Never merge, approve or apply. Never use --no-verify. In the PR body give request counts before and after per place.

Size: 14 files, 700 lines
Design: none (nothing visible changes)

## Batch answer shape
Every batch returns [{<id keys>, ok: true, data} or {<id keys>, ok: false, error: {code, message, details, hint}}] in the order asked. ok means only that the single function did not raise; a refusal it returns stays inside data. Night batches take [{event_series_id, occurrence_id}]. The event view takes p_targets [{series_id, occurrence_id}] plus p_viewer and echoes the target as `target`. One failed item behaves exactly as that item's failed single call does today. A failed whole batch behaves as all single calls failing today.

## Deliverables (numbers match the job's place list)
4. src/modules/admin-organisers/AdminOrganisersPage.tsx (~316): admin_organiser_ownership_batch_v1 and admin_organiser_invites_batch_v1 instead of 2 reads per row. "Show more" reads only the new rows or refreshes as today.
6. src/modules/organiser/p3/r4/MatchStates.tsx (~134, used by R4EventsMatch.tsx): organiser_series_repeat_rules_batch_v1 instead of the full workspace per live weekly series. After "Keep it going" the list must show fresh data: keep or refresh eventWorkspaceQueryKey too.
8. src/modules/organiser/p3/dash/pastNights.ts and p3/r4/R4Compare.tsx: organiser_raffle_nights_batch_v1 (at most 50 series per call) and ticket_door_counts_batch_v1. Compare stays all-or-nothing as today.
9. event_view_batch_p5 (at most 100 targets per call) instead of one event_view_p5 per id in src/pages/FestivalHub.tsx, src/pages/VendorDetail.tsx, src/modules/organiser/p3/v2/TicketsV2.tsx and v2/EveryBody.tsx. Anonymous visitors must still work.
11. src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx (~125): get_party_chat_unread_batch_v1. Keep the UNREAD_KEY + chatId cache entries (the batch fills them, or both are refreshed) so reading a chat then going Back shows the right badge. Signed out: no call.
12. src/modules/organiser/p3/v2/forwardTeachers.ts: organiser_occurrence_programmes_batch_v1 instead of one programme read per later date. The writes stay as they are. A failed read must never lose the chosen teachers.

Do not touch refunds (TicketListRefunds.tsx): a later job owns it. Keep today's React Query keys unless stated; old single functions stay in the database.

## Done when
Tests show one request for many items at each place, the same result as before, and one failing item leaving the others shown.

## Files
- src/modules/admin-organisers/AdminOrganisersPage.tsx
- src/modules/organiser/p3/r4/MatchStates.tsx
- src/modules/organiser/p3/r4/R4Compare.tsx
- src/modules/organiser/p3/dash/pastNights.ts
- src/pages/FestivalHub.tsx
- src/pages/VendorDetail.tsx
- src/modules/organiser/p3/v2/TicketsV2.tsx
- src/modules/organiser/p3/v2/EveryBody.tsx
- src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
- src/modules/organiser/p3/v2/forwardTeachers.ts

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: festival and vendor pages load as today; signed-in-only reads make no request.
- No signal: each screen shows what it shows today when the reads fail; typed input and chosen teachers are kept.
- Reload or Back: chat badges and "Keep it going" show fresh data.
- Second save: apply teachers twice behaves as today.
- Account type: same access rules as the single functions; refused items behave as today.
- Off or not loaded: empty id list makes no request.
