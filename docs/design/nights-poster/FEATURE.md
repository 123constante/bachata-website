> Owner: "Its too big" ... "Option 2 but we are not basing it on cities - also it needs to show explain what the group is about" ... "Plan it together" ... "everyone that night" ... "Add Sunday, join several" ... "Say what exists".
Mockup (frozen after "build this"): https://claude.ai/artifact/EfYn5zTYTtUDfjzTPVojn8 v12. Switch: new, default OFF (name proposed: nightsPosterCard).
Read 2026-12-12 from C:\dev\Website (PartyWeekPicker.tsx, partyWeekApi.ts, PartyChatCard.tsx, PartyChatScreen.tsx) and admin migration 20261201144611_afterparty_week_v1.sql.

## Journeys
1. Dancer, signed in, nobody in tonight: Nights tab -> sees tonight card -> Count me in -> "You're in" -> waits -> email -> opens chat from card.
2. Dancer opens Other nights -> taps a day -> joins that night too (several nights allowed: one opt-in per date today).
3. Dancer joined -> Leave <day> (allowed only until the chat opens; server answers chat_open after).
4. 7th person joins -> chat opens at once -> card shows chat-open state with Open the chat (+ unread badge, Muted line).
5. Chat closed (12:00 London day after the night) -> card says chat closed.
6. Invite a friend -> share link (NEW, not built) -> friend lands logged out -> sign in -> back to that night.
7. Same card on Home (where='home') shows nothing on error; Nights shows Try again.
8. Logged out / no dancer profile / banned: card hidden (server returns hidden). Back button: leaves Nights as today.
9. Abandon: closes app after joining; email later is the only nudge.

## Data sources (read)
- get_party_week_v1: 7 days today..today+6 London, per day state none|in|open|left|closed, city_id, city_name, chat_id, closes_at. Banned -> hidden. Never a count.
- register_party_interest_v1(p_city_id, p_party_date): needs a CITY, groups per (city, date), opens at 7th join, errors not_today|date_out_of_range|city_not_found. leave_party_date_v1: error chat_open once open.
- get_party_chat_unread_v1 (unread, muted), set_party_chat_muted_v1. Chat screen: report_party_chat_message_v1 exists; mute exists; NO block found; names shown = display_name.
- MISMATCH (decided Q1): mockup says "everyone that night"; server groups by city and join needs a city. Owner kept city groups, card hides the choice.
- MISMATCH (decided Q2): counter needs a count the server never returns. Owner wants it shown: server change.

## Grid (screens x situations)
Screens: A card not joined | B card joined | C card chat open | D card chat closed | E Other nights row
loading: A,B,C,D,E mocked (7 ghost days, as today) | error: A,B,E mocked (Could not load + Try again) C,D n/a: same reply as A | empty: n/a all, a week always has 7 days
one/many(>100): n/a all, no list, never a count | past: n/a all, days start today; week moves = "That night has passed. Pick another." (mocked A,B,E)
cancelled: n/a all, no cancelled concept | no access: hidden card (banned/logged out/no profile) mocked for A | slow phone: A,B mocked (button shows Joining... and is disabled, no double send)
Extra: joined several nights (E, B) mocked; offline tap on Join keeps place, shows Could not join (A,B) mocked.

## Silent decisions (default)
- Title "Nights" removed from the page.
- Default night: first open chat, else a ticket date, else tonight (existing defaultDay).
- Other nights opens the 7-day row; the joined nights keep their star.
- Chat closes 12:00 London the day after: tape says "One-night chat"; no date on the card (owner).
- Chat lives in this app; email on open ("We'll email you when it opens here").
- Name line: "Only people in the chat see your name." (display name; no first-name-only change)
- Safety line: "You can mute the chat or report a message." (Q3 yes).
- Example chat bubbles are fixed text, labelled Example, hidden once joined.
- "Leave <day>" is a text link; if the chat is open, it is not shown.
- Errors keep what you did: no typed input here; the tapped night stays selected.
- Sample bubble "pre-party at 8" is only an example.

## Done sentences
1. The live Nights card at 390x844 matches the frozen mockup in every state (not joined, joined, joined+other night, chat open, closed).
2. Tapping Count me in joins the selected night and the card shows You're in; it never double-joins on a fast second tap.
3. A joined dancer can join further nights; each joined night keeps its star; Leave removes only the viewed night.
4. When a night's 7th dancer joins, the card shows Open the chat for everyone in that night's group.
5. A join or leave that fails shows a message and leaves the card as it was.
6. A night that has passed shows "That night has passed. Pick another." and moves the picker.
7. The card is hidden, with no error, when not signed in, banned or without a dancer profile.
8. With the switch off, the live Nights screen looks and works as today.
9. The card shows how many have joined that night in the dancer's group (count only, never names).
10. Typed input is never lost on any error (nothing is typed here; the chosen night is kept).

## Owner answers (2026-12-12)
Q1: keep city groups, hide the choice (no stored-data change). Card joins the dancer's home city silently. OPEN: dancer with no home city / city list failure -> card must still work (ask city then; checklist gap, critique to judge).
Q2: show how many joined (owner overrides the "never a count" rule). Needs a server change: get_party_week_v1 returns joined count per night. Count only, no names. Admin repo migration, shape survey first.
Q3: add safety line "You can mute the chat or report a message." (both exist today).
Q4: leave Invite a friend out of the first release (joined card shows Other nights only; mockup needs that change).

## CRITIQUE PICK (owner 2026-12-12): Build this: Pro
- Count: shown ONLY on nights the dancer joined, as "N of 7", only when N>=3; non-joined nights show "7 open the chat". One admin migration: get_party_week_v1 adds joined count for in-nights; update the 3 "Never a count" comments on purpose (overrides 2026-12-01 rule).
- No home city / city not in list / cities query fails: inline city picker on the card (reuse existing "Other city" logic), never a dead end.
- Hide Leave once chat open. Invite a friend removed (journey 6 struck). Join silently uses home city; "already in <city> group that night" message kept.

## Worker note
Write INVENTORY.md first (every field, state and option from the admin app, the current Website and the public page, file:line cited, GAPs listed) BEFORE building, and end the PR body with a coverage count.
