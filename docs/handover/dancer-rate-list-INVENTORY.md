# Inventory: Nights tab and level vote (before the rate list, S4a)

Paths are under `src/modules/dancer-app/screens/nights/` unless stated. Written before any code.
Switch: `DANCER_RATE_ENABLED()` (`heldRatings.ts:11`), default OFF.

## Nights tab today (`NightsScreen.tsx`)
| # | Item | Where |
|---|------|-------|
| 1 | Going switch off renders `NightsOff` (title, party card, then the rate list when the rate switch is on, else one line); it makes no going read | NightsScreen.tsx:243, NightsOff.tsx |
| 2 | Party week picker or party chat card, flagged | NightsScreen.tsx:147 |
| 3 | State loading: "Loading your nights&hellip;" | NightsScreen.tsx:156 |
| 4 | State error: "We couldn't load your nights." + Try again | NightsScreen.tsx:157 |
| 5 | State empty (poster look): "No nights yet." card | NightsScreen.tsx:163 |
| 6 | State empty (plain look): EmptyState with going words | NightsScreen.tsx:169 |
| 7 | Upcoming section, rows, empty line | NightsScreen.tsx:184-199 |
| 8 | Past section (`nights-past`), rows, empty line | NightsScreen.tsx:200-222 |
| 9 | Row fields: date block, name (link or text), status pill, place and time, note, QR button | NightsScreen.tsx:~75-125 |
| 10 | Level vote on the FIRST past row of each series, only when listed, has a series id and status `ended` | NightsScreen.tsx:104 |
| 11 | `?focus=<series>` outlines and scrolls to that series' past row | NightsScreen.tsx:~137 |
| 12 | Ticket QR sheet when the QR switch is on and there are upcoming nights | NightsScreen.tsx:~228 |

## Level vote today (`LevelVote.tsx`, `src/hooks/useSeriesLevelRating.ts`)
- Options: Mostly beginners, Mixed, Strong (`LEVEL_OPTIONS`, useSeriesLevelRating.ts:7). Labels carry emoji data; the vote shows only the label.
- Nothing renders until the series summary is non-null, i.e. public (LevelVote.tsx:46).
- Done state: "You said: X" + Change (LevelVote.tsx:49-58).
- Vote state: radiogroup "What level was it?", `aria-checked`, disabled while rating or when `canRate` is false (anonymous or signed out) (LevelVote.tsx:61-78).
- Held: `isProfileIncompleteError` stashes in the ONE-HOUR slot (`stashPendingLevelRating`, useSeriesLevelRating.ts:~95), line "Finish your profile to rate. ..." + link "Finish my profile" (LevelVote.tsx:80), replayed when the profile is complete (LevelVote.tsx:30).
- Failure: "Couldn't save your answer. Please try again." (LevelVote.tsx:11, 88).
- Summary read: `series_level_summary_p5_v1` (useSeriesLevelRating.ts:27), stale 60 s.
- Write: `rate_series_level_p5_v1({p_series_id, p_level})`; invalidates `['series-level-summary', id]`.

## Held ratings (`heldRatings.ts`)
`holdRating`, `heldRatingsFor(userId)`, 7-day TTL, one entry per person+series (:56-65). Sent by `useSendHeldRatings` once the profile is complete (:84). No exported delete (the rate list removes an entry after a successful save with a local helper; see GAP 3).

## Events source
- `getCalendarEvents` (`src/integrations/supabase/eventRpcs.ts:374`) does NOT pass `p_include_past`. The RPC has `p_include_past boolean DEFAULT false` (generated type: `types.ts` `get_calendar_events_v2` Args). The rate list calls the typed RPC with `p_include_past: true` itself.
- Row fields used: `event_id`, `name`, `is_cancelled`, `type` (classes stay).

## Public event page level control
`src/modules/event-page/bento/BentoPage.tsx` and `blocks/DerivedLevelBadge.tsx` read the same summary and the same write RPC; same three options.

## Admin level data (read-only check of the function definitions)
- `series_my_levels_p5_v1(p_series_ids uuid[])` returns `{ok:true, levels:{<id>: level|null}}`; `{ok:false,error:'not_signed_in'|'too_many'}`; max 200 ids; non-public series are left out. An input id may be the public event id or the series id.
- `get_calendar_events_v2(range_start, range_end, city_slug_param, p_include_past)`.

## GAPs
1. No list exists for a dancer with no nights (empty state only). Built by S4a.
2. `getCalendarEvents` cannot ask for past events. Worked around by calling the RPC directly (no shared helper changed).
3. No exported way to delete one held entry; a successful save must stop an older held answer overwriting it later. The rate list rewrites the same storage key with the entry removed.
4. The profile has `based_city_id` but no slug; the slug is read from `cities` by id.
5. The shared vote hook stashes in the one-hour slot on refusal; the rate list does not use the hook, and clears the slot after a refusal.

## Switch-off check
With `VITE_ENABLE_DANCER_RATE_AND_GROUP` off, NightsScreen renders no RateList and imports it only lazily, so rows 1-12 and the level vote are unchanged (tested).

Coverage: 12 Nights items + 7 level-vote items + 3 held-rating items + 3 source items = 25 items listed; 5 GAPs.
