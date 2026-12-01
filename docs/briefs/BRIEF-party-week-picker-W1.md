Branch: claude/party-week-picker
Size: 5 files, ~400 lines
Brief-version: 2
Model: opus
Lane: normal

# WEBSITE: After-party 7-day picker W1 -- the shared PartyWeekPicker component (flag VITE_ENABLE_PARTY_WEEK, off, NOT mounted yet)

Owner "build this" 2026-12-01 on the 7-day picker mockup (https://claude.ai/artifact/1ypwdnzVpeXJuYWwfoCcCx). The party chat is one group per CITY per DATE, not tied to any event or ticket. A dancer picks any night from London today to today+6, picks a city, joins. No ticket needed. Chat opens at the 7th join (even days early), closes noon after the night. Leave allowed until that chat opens. Head count is NEVER shown. This PR builds the component only; W2 mounts it on Home and Nights. Work on a NEW branch from `main`. NEVER run `gh api`.

## RPC facts (admin migration 20261201144611_afterparty_week_v1, applied on prod + merged admin#2703 2026-12-01; keys re-checked against merged SQL)
- `get_party_week_v1()` -> `{ok:true, hidden:false, today:'YYYY-MM-DD', days:[7 x {date, state, city_id, city_name, chat_id, closes_at}]}`, today first. state: `none | in | open | left | closed`. Banned -> `{ok:true, hidden:true, days:[]}`. Else `{ok:false, error:'not_signed_in'|'no_dancer_profile'}`.
- `register_party_interest_v1(p_city_id uuid, p_party_date date)` -> join. Read ONLY `ok` and `error` from the reply (its other keys describe a different card). Errors: `not_today` (date before today) and `date_out_of_range` (beyond today+6) both mean "the week moved". Reply key `already_in_city_name` = already in that date in another city (no move): after the refetch the day shows `in` for that other city, plus `p.err` "You&rsquo;re already in the <City> group that night." `city_not_found` = treat as unknown error. The reply's own `state` describes TODAY's card: a future-date join that answers `state:'none'` is NOT a failure.
- `leave_party_date_v1(p_party_date date)` -> `{ok:true, already:bool}` or `{ok:false, error:'chat_open'|'date_out_of_range'|...}`.
- After EVERY join or leave (ok or not), refetch the week (`invalidateQueries`) and draw from the week, never from the join/leave reply (/critique fix 2).
- Call with `rpcLoose` (`@/integrations/supabase/rpcLoose`) like `screens/nights/partyChatApi.ts`. Reuse from partyChatApi.ts: `fetchActiveCities`, `fetchPartyUnread`, `UNREAD_KEY`. Home city: `useMyDancerEdit()` (`based_city_id`, `city_name`) as PartyChatCard.tsx does.

## What main lacks
- no week picker -- grep: PartyWeekPicker
- no code calls get_party_week_v1 -- grep: get_party_week_v1
- no leave -- grep: leave_party_date_v1
- no switch listed -- grep: VITE_ENABLE_PARTY_WEEK

## Files
All inside src/modules/dancer-app (keep dancer-area isolation), plus the one featureFlags.ts line.
1. NEW `src/modules/dancer-app/screens/nights/partyWeekApi.ts`: `parsePartyWeek` (strict: 7 days with valid YYYY-MM-DD dates and known states, else null; `open` without chat_id -> treat as `in`; unknown state -> `none`), `fetchPartyWeek` (null on any error), `joinPartyDate(cityId, date)`, `leavePartyDate(date)` -> `{ok, error}`, never throw. `PARTY_WEEK_ENABLED = () => import.meta.env.VITE_ENABLE_PARTY_WEEK === 'true' && PARTY_CHAT_ENABLED()` (from `./partyChatFlag`), read at call time so tests can flip it.
2. NEW `src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx`: default export. Props `{ where: 'home' | 'nights'; ticketDates?: string[]; startDate?: string | null }`. Renders nothing when the flag is off (and makes NO RPC call), no user, week hidden, or ok:false.
3. NEW `src/modules/dancer-app/screens/nights/partyWeekPicker.css`: all rules scoped `.dancer-app[data-look="poster"] .pwk ...` (tokens --b-* are set on `.dancer-app[data-look="poster"]` in theme/gigPoster.css; reuse them, invent none). Own button/kick rules (the Nights page has no `.ph`).
4. NEW `src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx`.
5. EDIT `src/lib/featureFlags.ts`: add `partyWeek: import.meta.env.VITE_ENABLE_PARTY_WEEK === 'true',` next to `partyBox` (l.285), same comment style. The picker does NOT import featureFlags (isolation); it reads import.meta.env as AfterPartyBox.tsx does.

## What to build
0. Write INVENTORY.md first (work notes, not committed into src): every RPC state/error above, every mockup case H1-H7 N1-N2, PartyChatCard.tsx behaviour you replace (read only), GAPs. End the PR body with coverage count.
1. Box `section.pwk` (aria-label "After-party: pick a night"): kick "Pre-party or after-party?", h4 "Pick a night this week".
2. Seven day buttons in `div.days` (role group, aria-label "Pick a night"): 3-letter weekday (Tue) + day number in `<b>`. Dates from the week reply (London, server). Classes: `sel` = the shown day; `in` = state in|open (red dot); `.tk` badge "TIX" when the date is in `ticketDates`; `.ct` red badge = unread count for an `open` day (fetchPartyUnread per open chat_id, key `[...UNREAD_KEY, chatId]`, hidden when muted or 0, 99+ cap). Each button min 48px tall in px, aria-label like "Saturday 5 December, you're in London" / "Friday 4 December, chat open, 4 new messages" / "Tuesday 1 December".
3. Which day starts selected: first `open` day; else `startDate` if inside the week; else today. Tapping a day selects it (no RPC).
4. Panel `div.pick` under the days, by the selected day's state. Date line `div.d`: "<Weekday D Month>", or "Tonight &middot; <Weekday D Month>" for today. Date words: `dateParts(date)` from `./nightsDates` (fullWeekday, day, month).
   - `none`: p "Join the <City> group. The chat opens when 7 dancers join, then you plan where to go together." City buttons: home city button "Join <Home> group" if the profile has a home city that is in the active city list; ONE active city in total -> that city's button directly (no list); else "Other city" button -> list of active cities (fetchActiveCities) + Back. Join button disabled + "Joining&hellip;" while sending; a ref stops double sends.
   - `in`: stamp `span.in2` "You&rsquo;re in"; p "<City> group. The chat opens when 7 dancers have joined. We&rsquo;ll email you when it does."; ghost button "Leave this night" -> leave, disabled + "Leaving&hellip;" while sending.
   - `open`: h4 "<City> group is open"; p "Plan your pre-party or after-party with the group."; button "Open the chat" -> navigate `/app/party-chat/<chat_id>`.
   - `left` and `closed`: p "This night&rsquo;s chat has closed for you." No buttons.
5. Loading: 7 `span.day.ghost` placeholders + p "Loading this week&hellip;" (no buttons).
6. Failures (typed input never lost; the selected day and chosen city stay):
   - join/leave network or unknown error: `p.err` role alert "Could not join. Try again." / "Could not leave. Try again.", button re-enabled.
   - `not_today` / `date_out_of_range` on join or leave: refetch; `p.err` "That night has passed. Pick another."; selection moves to the default rule of step 3.
   - leave `chat_open`: refetch (day now shows open); no error line.
   - week fetch fails: where='home' -> render nothing; where='nights' -> box with p "Could not load this week." + ghost button "Try again" (refetch).
   - cities fetch fails after Other city: p.err "Could not load cities. Try again" + retry button; the home city button still works.
7. Query: key `['party-week', userId]`, retry false, staleTime 30_000. Joins/leaves invalidate it AND `['party-card']` (bell + old card) AND `UNREAD_KEY`.
8. Words in JSX use HTML entities (&rsquo; &hellip; &middot;), never raw Unicode punctuation.

## CSS (approved mockup; prefix every rule with `.dancer-app[data-look="poster"] .pwk`)
```
.pwk{margin:18px 16px 0;border:2px dashed var(--b-ink);border-radius:4px;padding:12px 12px 14px;background:rgba(255,250,240,.7);position:relative;color:var(--b-ink);font-family:"Bricolage Grotesque",sans-serif}
.kick{display:block;font:800 12px/1 "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--b-red)}
h4{font-size:21px;font-weight:800;letter-spacing:-.03em;line-height:1.05;margin:6px 0 0}
p{font-size:14px;font-weight:500;line-height:1.35;margin:6px 0 0}
.days{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:10px}
.day{position:relative;height:56px;border:2px solid var(--b-ink);border-radius:4px;background:var(--b-stub);display:grid;place-items:center;align-content:center;gap:1px;font:800 11px/1 "JetBrains Mono",monospace;letter-spacing:.04em;text-transform:uppercase;color:var(--b-ink);padding:0}
.day b{font:800 19px/1 "Bricolage Grotesque";letter-spacing:-.02em;text-transform:none}
.day.sel{background:var(--b-ink);color:var(--b-bg)}
.day.in::after{content:"";position:absolute;left:50%;bottom:-7px;transform:translateX(-50%);width:14px;height:14px;border-radius:50%;background:var(--b-red);border:2px solid var(--b-bg)}
.day .tk{position:absolute;top:-6px;right:-5px;background:var(--b-bg);border:1.5px solid var(--b-ink);border-radius:3px;font:800 8px/1 "JetBrains Mono",monospace;padding:2px 3px;color:var(--b-ink)}
.day .ct{position:absolute;top:-8px;right:-6px;min-width:20px;height:20px;border-radius:10px;background:var(--b-red);color:#fff;font:800 11px/20px "Bricolage Grotesque";text-align:center;padding:0 4px}
.day.ghost{border-color:var(--b-dim);background:var(--b-tint);color:transparent}
.pick{margin-top:14px;border-top:2px solid var(--b-ink);padding-top:10px}
.pick .d{font:800 12px/1 "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--b-mute)}
.btn{display:flex;width:100%;min-height:46px;margin-top:10px;align-items:center;justify-content:center;background:var(--b-red);color:#fff;font-weight:800;font-size:15px;border-radius:23px;border:2px solid var(--b-red)}
.btn.ghost{background:transparent;color:var(--b-ink);border-color:var(--b-ink)}
.btn:disabled{opacity:.6}
.in2{display:inline-block;transform:rotate(-4deg);border:3px solid var(--b-red);color:var(--b-red);font-weight:800;font-size:17px;padding:2px 10px;border-radius:6px;margin-top:8px}
.err{color:var(--b-red);font-weight:700}
```

## Tests (table-driven, vitest + RTL, mock rpcLoose)
Flag off (either flag) = nothing rendered, no RPC. Every state none/in/open/left/closed x where home/nights. Start-day rule (open first, startDate, today, startDate outside week). TIX badge. Unread 0 / 4 / muted / 120 -> 99+. Join home city; one active city shows it directly; Other city list + Back; cities fail + retry; join ok -> week refetched (assert the week RPC called again, reply keys ignored); join fail keeps day + city and shows the line; date_out_of_range -> line + refetch; double tap = one join; leave ok / fail / chat_open; week fail home = nothing, nights = Try again works; hidden = nothing; no head count text anywhere (assert no digit-people text). Loading = 7 ghosts.

## Do not touch
supabase/**, workflows, scripts/**, .env*, PartyChatCard.tsx, AfterPartyBox.tsx, any Home or Nights screen file (W2 mounts it).

## Done when
`npx vitest run src/modules/dancer-app/screens/nights` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; `node scripts/check-dancer-area-isolation.mjs`; PR body from template, title `feat(dancer-app): after-party week picker component (flag VITE_ENABLE_PARTY_WEEK off, not mounted)`.
