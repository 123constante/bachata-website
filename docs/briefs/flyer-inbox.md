# Brief: Flyer inbox: data layer, route and inbox list
Brief-version: 2
Branch: feat/flyer-inbox
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 10 files, 900 lines
Design: branch feat/flyer-inbox-draw (ac7fe4a97), prototype/flyer-inbox/screens/flyer-inbox/ (owner said "build this")

## Goal
First screen of the admin-only Flyer inbox at /account/flyer-inbox: the list of waiting flyer cards, urgent first, on real data. Opening a card, sharing from the phone and saving come in later jobs.

## What main lacks
- No flyer inbox screen or route -- grep: flyer_inbox_list_v1(

## Files
- app/routes.ts
- src/components/AnimatedRoutes.tsx
- app/routes/account.flyer-inbox.tsx (new)
- src/modules/organiser/flyer-inbox/inboxApi.ts (new; calls and row model)
- src/modules/organiser/flyer-inbox/match.ts (new)
- src/modules/organiser/flyer-inbox/InboxPage.tsx (new)
- src/modules/organiser/flyer-inbox/Inbox.tsx (new)
- src/modules/organiser/flyer-inbox/parts.tsx (new)
- src/modules/organiser/flyer-inbox/__tests__/inboxModel.test.ts (new)
- src/integrations/supabase/types.ts (only the flyer_inbox entries)

## What to build
1. Start from the drawn files: git show origin/feat/flyer-inbox-draw:prototype/flyer-inbox/screens/flyer-inbox/{Inbox.tsx,parts.tsx}. Copy them as they are: same classes, sizes and words. Change only imports, made-up data to real data, and the parts that open screens not built yet (rows do not open, no one-tap save button, no "add a flyer" action until later jobs). Do not copy data.ts or any made-up data.
2. Route: copy the pattern of app/routes/raffle-win.tsx (own route, noindex), register account/flyer-inbox above the catch-all in app/routes.ts, add it in AnimatedRoutes.tsx. Lazy load: the eager bundle must not grow. If a test lists routes or public files (app/catchallGate.test.ts), add the entry there too.
3. Data: flyer_inbox_list_v1 (returns {ok, to_check, cards}; 50 a page), flyer_inbox_match_v1, flyer_inbox_save_v1 (bin and put back). Their exact shapes are in the admin repo file supabase/migrations/20270328100933_flyer_inbox_cards_v1.sql. Pictures are private (bucket flyer-inbox): use signed URLs. Admin check: src/hooks/useIsAdmin.ts. No link to the page from anywhere yet.
4. match.ts: port lib/flyerMatch.ts and lib/flyerChanges.ts from the admin repo, with their tests (tests/flyerMatch.test.ts, flyerChanges.test.ts) into __tests__/inboxModel.test.ts. An unsure match picks nothing.
5. Row model in inboxApi.ts: card + match data to one drawn row (title, event name, date, the short "what" line, tone, "date passed", cancelled badge). The "what" line counts only differences that the match data can show.
6. read can be null or missing fields: never crash, show the drawn unread or reading row. A card 'reading' for over 3 minutes shows Try again (it calls the flyer-inbox-read function with {card_id, today}, which another job builds; a failure shows the plain error).
7. Loading, error and offline use the site's standard states.

## Read contract (the same text is in the D1, E1 and W1 briefs; do not change field names)
`flyer_inbox_card.read` jsonb:
{ "kind": <FlyerKind of event-flyer-read/schema.ts> | "cancelled" | "moved",      // top level: the inbox sorts on it
  "events": [ { ...every FlyerRead field of event-flyer-read/schema.ts,
                "kind": as above,
                "description": string|null (max 500),
                "people": [ { "name": string, "role": string|null } ],            // max 12
                "date_guests": [ { "date": "YYYY-MM-DD", "names": [string] } ],   // max 31
                "moved_from": "YYYY-MM-DD"|null, "moved_to": "YYYY-MM-DD"|null,
                "pause_until": "YYYY-MM-DD"|null } ] }                           // events: 1..31
Top-level kind: "cancelled" or "moved" if any event says so, else the first event's kind.
Saves (built by D1):
- flyer_inbox_read_v1(p_id uuid, p_read jsonb, p_status text) returns jsonb  -- service_role only
- flyer_inbox_apply_v1(p_card_id uuid, p_expected_version integer, p_items jsonb, p_programmes jsonb) returns jsonb  -- admin
  p_items: the array event_command_batch_p5 takes ([{envelope, restore_rooms}])
  p_programmes: [{ "occurrence_id": uuid, "expected_version": int, "sessions": <p_sessions of organiser_set_occurrence_programme_v1> }]

## Do NOT touch
EventCalendar.tsx, calendar/**, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/organiser/p3/** (import only), supabase/**, workflows, scripts/**, .env*, app/root.tsx, public/**, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the sign-in prompt the site already uses; signed in but not admin: "no access", and no inbox call is made.
- No signal: standard offline or error state with retry; nothing lost.
- Reload or Back: the list comes back at the same place.
- Second save: bin with an old version is refused: reload the row and say so.
- Account type: admin only.
- Off or not loaded: empty inbox shows the drawn empty state; reader off leaves failed cards with "Could not read it".

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), 390x844 and 320 wide; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.

## Prototype checklist
- [ ] "N to check" heading and count
- [ ] one row per card: picture, title, event name, date, "what" line with its tone tag
- [ ] urgent (cancelled, moved) rows first
- [ ] "date passed" and cancelled badges
- [ ] reading row; Try again after 3 minutes
- [ ] unread row
- [ ] bin and put back, as drawn
- [ ] empty state
- [ ] row tap, one-tap save and add flyer: later jobs, not wired here
End with a tap table (button | destination | prototype/OLD); any OLD row = not done.
