# INVENTORY: /festivals poster grid card

Source of fields: `get_public_festivals_list_v1` mapped in `src/lib/festivalsList.ts:29-36,56-67` (`FestivalListItem`). Current card: `src/pages/FestivalHub.tsx` (card block under `StaggerContainer`). Admin festival fields (bachata-admin-11april) and the public event page were NOT read here: this clone holds only the website repo (see NOT verified).

| Field / state | Source | Grid card |
|---|---|---|
| id | festivalsList.ts:61 | shown (tap target `/event/:id`) |
| name | festivalsList.ts:62 | shown, never clamped |
| city | festivalsList.ts:63 | shown; empty -> "Location TBA" |
| date (start_date) | festivalsList.ts:64 | shown (badge + countdown) |
| start_time (starts_at) | festivalsList.ts:65 | fallback when no date |
| poster_url | festivalsList.ts:66 | shown; null/broken -> gradient initial tile |
| "Festival" chip | FestivalHub.tsx old card | dropped (owner brief) |
| crew pills | FestivalHub.tsx (flag festivalCrewPillsRemoved) | dropped |
| star | FestivalHub.tsx old card | dropped |
| "View details & find crew" | old card | dropped (whole card taps) |
| Going row | FestivalHubGoing.tsx, GOING_CHECKIN_ENABLED | kept under city |
| music styles | not in list RPC | deliberately not shown |

GAPs (list does not carry): end date (so "On now" is not possible; start day reads "Today"), price, styles, country.
Note: `filterUpcomingFestivals` drops festivals with no `date`, so the no-date states only occur for rows with `start_time` but no `date`... which are also dropped; they stay as defensive states.

Coverage: 6 list fields found / 6 shown (id, name, city, date, start_time, poster_url); 4 old-card elements deliberately dropped; 1 kept (Going).
