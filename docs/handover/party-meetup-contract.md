## Party meet-up: contract for the site and admin screens

Server side: migration `20270328101103_party_meetup_v1`, edge functions `party-meetup-faces` (new) and `party-chat-open-email` (extended). Nothing shows
on today's screens until a screen calls these.

- **Night** = one city and one London party date. After midnight, last night's chat is still open until noon: pass the date from the
  chat (`get_party_chat_v1` → `chat.party_date`), not today's date.
- **Joined** = signed in, joined that city and date (`register_party_interest_v1`), not banned, not removed, not left. The server
  never says which of these is missing: it is always `not_joined`.
- All typed text (ideas, places) is plain text: show it as text and **never make a link clickable**, also inside the "Where?" chat post.
- Every save answers `{ok: true, already, meetup}` or `{ok: false, error}`. `meetup` is the fresh card read: replace the whole card with it.
  `already: true` = nothing changed (double tap, second phone). Keep the typed text on `ok: false` or no answer. Drop a reply that is
  older than the newest one you showed.

### The read: `get_party_meetup_v1(p_city_id uuid, p_party_date date = today)`

Who: anyone, signed in or out. Use POST (`supabase.rpc`), not GET.

```
{ ok: true, date, joined, closed, paused, chat_id | null,
  options: MeetOption[], parties: MeetParty[],
  my_party: party id | "unsure" | null, needs_party, my_idea_used, my_places_left | null, blur_pending,
  wheres: [{ id, option_id, party_id | null, label, message_id, picked, plan_place_id | null, places: MeetPlace[] }] }
```

| Shape | Fields |
|---|---|
| `MeetFace` | `{name, photo or null}`. Option picked by the caller (or the caller's own face): first name and photo address. Not picked: `name` is one initial (may be `""`) and `photo` a tiny `data:image/png` (8 x 8, stretch it) or null. null = draw the initial |
| `MeetOption` | `{id, label, count, faces (max 3), on, canReport, reported}`. `id`: `before`, `party`, `after`, or `idea:<uuid>` |
| `MeetParty` | `{id, name, venue or null, count, faces}`. Live parties of that date and city. Faces are sharp only for the caller's own party |
| `MeetPlace` | `{id, text, by, count, faces, agreed, mine, reported}`. `by` is a first name, or an initial when the caller has not picked that option |

- `count: 0` means nobody yet: **show no number**. Counts can be higher than the faces.
- Not joined or signed out: `joined: false`, the three fixed options and the parties with counts, no faces, no own ideas (people type
  those, so they may hold a name), `wheres: []`.
- `needs_party: true`: the caller picked "Meet at the party" and has no party (not asked yet, or the party was hidden or cancelled). Ask "Which party?" again.
- `closed: true`: read only. It stays readable for joined people until the end of the day the chat closes.
- `blur_pending: true`: call `party-meetup-faces`, then read again. Do this once per read, not in a loop.

**In the chat.** Each `wheres` entry belongs to the app post `message_id` (an ordinary `announcement` message, body "3 of you want {label}. Where?").
Draw its places under that message; an old client just shows the text. `plan_place_id` is the plan: show "PLAN SET" there. It is the first
place 3 people agreed on; later places stay listed. For "Meet at the party", three people must share the **same party**; the label is "Meet at {party}"
and `party_id` is set. The posts arrive with the normal chat sync; read the card again when one arrives and with each sync while the chat is on screen.

### Saves (signed in, joined)

| Call | Does | Own errors |
|---|---|---|
| `party_meetup_pick_v1(p_city_id, p_party_date, p_option, p_party = null)` | One pick, no undo. `p_party` only with `party`: a party id, `"unsure"`, or null (tapped, not asked yet). "Not sure yet" can become a party later | `bad_option`, `idea_gone`, `party_gone`, `party_chosen` (another party is already chosen), `pick_removed` (by admin) |
| `party_meetup_idea_v1(p_city_id, p_party_date, p_text)` | Adds an idea (40 characters) and picks it. The same words as an option already there pick that one | `empty`, `too_long`, `idea_used` (one per person per night, also after it was removed) |
| `party_meetup_place_v1(p_where_id, p_text)` | Adds a place (60 characters) and agrees to it. The same words agree to the place already listed | `empty`, `too_long`, `too_many_places` (3 per person per chat, removed ones count), `idea_gone` |
| `party_meetup_agree_v1(p_place_id)` | One agree, no undo | `place_gone` |
| `party_meetup_report_v1(p_kind, p_id, p_reason = null)` | `p_kind`: `idea` (the uuid without `idea:`) or `place`. Once per person | `own`, `idea_gone`, `place_gone` |

Every save can also answer:

| Error | Say |
|---|---|
| `not_signed_in`, `no_dancer_profile` | Sign in / finish your profile |
| `not_joined` | Join tonight's chat first |
| `closed` | The chat closed at noon |
| `paused` | Party chat is switched off for now |
| `slow_down` | More than 10 saves in 10 seconds. Try again in a moment |

Signed out, these calls are refused by the database itself (HTTP 401, code 42501).

### Edge function `party-meetup-faces`

POST with the dancer's token, body `{city_id, party_date}`. Makes up to 6 missing blurred photos. `{ok: true, made}` or
`{ok: false, error: not_signed_in (401) | not_joined (403) | bad_request (400) | internal_error (500)}`. On any error keep the initials.

### Stop emails page: `/party-chat/stop-emails?t=<token>`

The page must change nothing when it opens (mail scanners open links). A button calls `party_meetup_stop_v1(p_token text)`; no sign-in.

| Answer | Say |
|---|---|
| `{ok: true, already: false}` | No more emails tonight |
| `{ok: true, already: true}` | Already stopped |
| `{ok: false, error: "link_old"}` | That night is over |
| `{ok: false, error: "link_bad"}` | This link does not work |

It stops the two meet-up emails for that night only. Mail apps use the one-click address
`party-chat-open-email?stop=<token>` instead (POST stops, GET goes to the page).

### Emails

Sent by the existing 5 minute cron and `PARTY_CHAT_EMAIL_ENABLED`; off = they wait, and are dropped once the chat closes. Per person per night at most one
"Where?" (at the first match in an open chat, to everyone in the chat then) and one "Plan set" (at the first plan). "Open the chat" goes to `/app/nights`, like the
open email. Someone who joins after the match gets no "Where?" email. A person who is removed, banned, left or stopped gets nothing still queued.

**The release job must** stop queueing the "chat is open" email, or a person can get three: remove the `INSERT INTO party_chat_open_notices` block
from `party_chat_on_open`. That job also owns the threshold (7), `leave_party_date_v1`, the chat leave path and the welcome message.

### Admin (`is_admin()`, else 42501)

| Call | Returns |
|---|---|
| `admin_get_party_meetup_v1(p_city_id, p_party_date)` | `{ok, people, ideas, places, reports}` for the night (city and date are in `admin_list_party_chats_v1`; a night with no chat yet works too). Without arguments: only `reports`, open ones of every night, newest first, 200 at most |
| `admin_remove_party_meetup_v1(p_kind, p_id)` | `p_kind`: `pick`, `idea`, `place`. `{ok, already}` or `not_found`. Also closes its open reports. An idea takes its "Where?" post and places with it |
| `admin_dismiss_party_meetup_report_v1(p_report_id)` | `{ok, already}` or `not_found`. For `kind: message` use the existing `admin_dismiss_party_chat_report_v1` |

- `people[]`: `{profile_id, name, avatar_url, state: in|left|removed|banned, picks: [{id, option, label, party, party_unsure, removed_at}]}`
- `ideas[]`: `{id, text, profile_id, name, removed_at, open_reports}`
- `places[]`: `{id, where_id, label, text, profile_id, name, agreed_count, is_plan, removed_at, open_reports}`
- `reports[]`: `{id, kind: message|idea|place, target_id, city_id, party_date, text, author_profile_id, author_name, reporter_profile_id, reporter_name, reason, created_at}`

`admin_remove_party_chat_member_v1` and `admin_ban_party_chat_v1` (unchanged to call) now also take off the person's picks, agrees, idea and places. This is final:
unbanning does not bring them back, and other people's picks on a removed idea go with it.

