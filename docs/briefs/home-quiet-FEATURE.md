"Do you think each section should have a title? ... Mentor me." Then: ticket stays big; rate + chat quieter, one shared look; chat must be understood ("meet up for a pre-party or after-party?"). Picked Look D (2026-12-12). Mockup: https://claude.ai/artifact/1G8Vwfc5Q1VjywfdfiVMJv (folder plans/home-quiet-mockups).

## Journeys
Actors: dancer with a ticket (logged in), dancer without a ticket, logged-out visitor, banned / no dancer profile.
1. Ticket holder opens Home at the door: ticket big, door code readable. Leaves by Back or app switch.
2. Opens Home, taps "Rate an event" -> Nights tab rate list (Link, unchanged).
3. Not joined: taps "Count me in" -> joined (or error, words stay). Leaves by Back.
4. Joined, waiting: sees "Waiting for 7" or "N more to open"; taps "Leave" -> back to not joined.
5. Chat opens (7 in): sees "Open the chat" -> opens chat in app.
6. Arrives from the emailed "it opened" link -> Home, same states as 5.
7. Chat closed for them: sees the closed line, no buttons.
8. Logged out / banned / no dancer profile / no day: chat row hidden (as today).
9. No usable home city: city picker (as today, not redrawn).
10. Slow phone / loading: "Loading this week…" line (as today).
Flags: chat row needs VITE_ENABLE_PARTY_WEEK + NIGHTS_POSTER_CARD (PartyWeekPicker where=home). Rate panel needs VITE_ENABLE_RATE_PANEL. New switch for the new look: off by default.

## Data sources (read from code on origin/main)
- Chat: get_party_week_v1 RPC -> PartyDay.joined (int or null), state, chat_exists. register_party_interest_v1 (join), leave_party_date_v1 (leave). Constant OPENS_AT=7 in partyWeekApi.ts:93. No new DB work found.
- Pill values: "Waiting for 7" when joined <3 or null (constant); "N more to open" = 7 - joined when 3..6 (live rule). At 1 more: "1 more to open".
- Rate panel: RateInvite.tsx static text + Link; no data.
- Not verified: that an email really goes out when the chat opens (line exists in code only). Backend not read.

## Grid (rows = Home rows; mocked = drawn in Look D)
| Row | empty | one | many | past | cancelled | loading | error | no access | slow |
| Ticket | n/a: unchanged | mocked as today | n/a: one ticket card per night, unchanged | n/a: not shown | n/a: unchanged | n/a: unchanged | n/a: unchanged | n/a: unchanged | n/a |
| Rate | n/a: static | mocked | n/a | n/a | n/a | n/a | n/a: Link only | n/a: hidden by caller | n/a |
| Chat not joined | mocked | mocked | n/a: one row per card; other-nights strip unchanged | n/a | n/a | not redrawn: live line | mocked "Could not join" | n/a: row hidden | n/a |
| Chat joined <3 | n/a | mocked | n/a | n/a | n/a | n/a | not drawn: "Could not leave" kept as today | n/a | n/a |
| Chat joined 3-6 | n/a | mocked | n/a | n/a | n/a | n/a | same as above | n/a | n/a |
| Chat open | n/a | mocked | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| Chat closed for you | n/a | mocked | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
Not redrawn, left as live (silent decision below): other-nights strip + "Join Sunday too", "Leave Saturday" weekday wording, city picker + its errors, week-load error, away line.

## Silent decisions (my default)
1. Copy changes only where Look D drew them; everything not drawn keeps live wording and logic.
2. "Leave" stays weekday-suffixed ("Leave Saturday") as live; the mock's bare "Leave" is drawing shorthand.
3. Mute-or-report line stays on the open-chat state, dropped from the waiting states (as drawn).
4. "Only chat members see your name" shown only when not joined (matches live).
5. Count wording at 1 more: "1 more to open" (singular).
6. Outlined red buttons for rate and "Count me in"; filled red only for "Open the chat" (the one action that matters).
7. Old round 7 badge, "In" stamp, tilt, red title sticker are removed in the flag-on look.
8. Tests that pin old words are updated in the same PR (partyPosterCard.test 41,44,45,59-62,118; partyPosterWire 128; dancerRateHome 96,109; dancerRateList 115).
9. Title "Meet dancers tonight" uses "tonight" only for tonight; other days use the weekday as live does ("Meet dancers Saturday"). Not drawn: needs owner OK.

## Done sentences
- At 390x844 the live Home matches Look D screen by screen with the flag on (shot-diff plus other-model reviewer).
- The ticket looks the same as today.
- Not joined: "Count me in" joins; on failure the row stays and says "Could not join. Try again."; nothing typed is lost (no typed input here).
- Joined with fewer than 3 shows "Waiting for 7"; 3 to 6 shows "N more to open" with N = 7 - joined.
- "Leave" returns to not joined; failure says "Could not leave. Try again."
- Chat open shows "Open the chat" and it opens the chat.
- Logged out, banned or no profile: no chat row, no empty gap.
- Rate row still goes to the Nights rate list.
- Flag off = today's Home, byte for byte.
- No stored-data or money change (copy + CSS + tests only).

## Self-check added
- Singular "1 more", days other than tonight, flag-off parity, email claim unverified, other-nights/city/week-error states left as live.

## Critique 2026-12-12 (owner: Home only)
Route: Smaller. Chat restyle under existing nightsPosterCard flag; rate row under ONE new switch; Home only, Nights tab untouched (scope via quiet prop, no change to .rl). New quietLine() beside joinedLine using OPENS_AT; "1 more to open" singular. Unverified: whether VITE_ENABLE_NIGHTS_POSTER_CARD is on in Vercel.
