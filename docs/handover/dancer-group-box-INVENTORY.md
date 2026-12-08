# Inventory: dancer group box (S2 of dancer-rate-and-group)

Files: `src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx` (P), `partyWeekApi.ts` (A), `partyWeekPicker.css` (C).
Callers: `NightsScreen.tsx`, `NightsOff.tsx`, `home/poster/PosterHome.tsx`, `home/poster/PosterHomePlain.tsx`.
Server: `get_party_week_v1` (7 days: date, state, city_id, city_name, chat_id, closes_at; now also joined, chat_exists). The admin app has no screen beyond remove-from-chat.
Verdict key: KEEP / CHANGE (new look under switch) / HIDE (hidden under switch, shown when off) / GAP.

| # | Item | Where | Verdict |
|---|------|-------|---------|
| 1 | Flag `PARTY_WEEK_ENABLED` (renders null when off) | A:5, P:41 | KEEP |
| 2 | Kicker `Pre-party or after-party?` | P:34 | CHANGE (becomes the h4) |
| 3 | Heading `Pick a night this week` | P:35 | CHANGE (`Pick a day this week` plain line) |
| 4 | Loading ghosts + `Loading this week…` | P:84-88 | KEEP |
| 5 | Load error `Could not load this week.` + Try again (nothing on home) | P:90-99 | KEEP |
| 6 | Hidden (banned / ok:false) renders nothing | A:21-24, P:101 | KEEP |
| 7 | Day buttons: weekday, number, TIX mark, unread count, joined dot, aria-label | P:176-194, C:6-11 | KEEP |
| 8 | Date line `.d` (`Tonight · Saturday 5 December`) | P:197 | KEEP |
| 9 | State none: `Join the <city> group.` + chat-opens-at-7 text | P:200-202 | CHANGE |
| 10 | Join button, only city: `Join <city> group` | P:203-207 | CHANGE (no city name when one city) |
| 11 | Join button, home city | P:208-212 | CHANGE (hidden when one city) |
| 12 | `Other city` / city list / `Back` / cities error + retry | P:213-230 | CHANGE (never with one city; kept with 2+) |
| 13 | State in: `You're in` stamp, `<city> group.` line, chat-opens text | P:233-235 | CHANGE |
| 14 | Leave button `Leave this night` / `Leaving…` | P:236-238 | CHANGE (`Leave the group`, hidden once chatExists) |
| 15 | State open: `<city> group is open` h4, plan line, `Open the chat` | P:242-246 | CHANGE |
| 16 | States left / closed: `This night's chat has closed for you.` | P:248 | KEEP |
| 17 | Errors: join, leave, week moved, already-in-other-city | P:127,131,137,152,155 | KEEP |
| 18 | Cities list loads only for state none | P:76 | CHANGE (every state, under switch) |
| 19 | Count of joined dancers / seven blocks / count line | -- | GAP (new) |
| 20 | `Temporary chat closes ...` tag | -- | GAP (new) |
| 21 | Confetti on join / first open | -- | GAP (new) |
| 22 | `PartyDay.joined`, `PartyDay.chatExists` not parsed | A:8,34 | GAP (new) |
| 23 | Server `closes_at` parsed but never shown | A:34 | GAP (used for tag weekday) |

Coverage: kept 8 (1,4,5,6,7,8,16,17), changed 9 (2,3,9-15,18; behind the switch), hidden under the switch 3 (old city-name text in 10,11,12 when one city), gaps 5 (19-23, all addressed by this PR).
