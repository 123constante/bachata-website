Branch: claude/party-box-home
Size: 5 files, ~380 lines
Brief-version: 2
Model: opus
Lane: normal

# WEBSITE: After-party box D2 -- the box under the ticket stub on poster Home (flag VITE_ENABLE_PARTY_BOX, off)

D1 (website#2669) gave every Home ticket `occurrenceId` (CardTicket, via OrderQrTicket). The DB (admin#2694, live on prod) has `get_party_box_v1(p_occurrence_id uuid)` and `join_party_from_ticket_v1(p_occurrence_id uuid)`. This PR adds the box on Home, behind a new flag, OFF. Work on a NEW branch from `main`. NEVER run `gh api`.

## RPC facts (prod, migration 20261201121024_afterparty_box_v1)
- `get_party_box_v1` -> `{ok:true, state, city_name, party_date, chat_id}`; state one of `none | in | in_other_city | open | closed | hidden`; or `{ok:false, reason:'not_signed_in'}`. `chat_id` only set for `open`.
- `join_party_from_ticket_v1` -> same shape as get_party_box_v1 on success; else `{ok:false, reason: not_signed_in | no_ticket | past | banned | no_city}`.
- Call with `rpcLoose` (`@/integrations/supabase/rpcLoose`), as `screens/nights/partyChatApi.ts` does.

## What main lacks
- there is no after-party box on poster Home -- grep: AfterPartyBox
- no code calls get_party_box_v1 yet -- grep: get_party_box_v1

## Files
- `src/modules/dancer-app/screens/home/poster/AfterPartyBox.tsx` (new): api inline (parse box, join), flag check inside: render only when `import.meta.env.VITE_ENABLE_PARTY_BOX === 'true' && PARTY_CHAT_ENABLED()` (from the nights partyChatFlag module). Prop `occurrenceId: string | null | undefined` -- falsy (null AND undefined, review nit N1) = render nothing, NO RPC.
- `src/modules/dancer-app/screens/home/poster/afterPartyBox.css` (new): `.ap` rules below, scoped `.dancer-app[data-look="poster"] .ph .ap` and `... .pp .ap`.
- `src/modules/dancer-app/screens/home/poster/PosterHome.tsx`: render `<AfterPartyBox occurrenceId={first.occurrenceId} />` right after `<PosterStubs tickets={tickets} />` (l.115) only when `anyValid`.
- `src/modules/dancer-app/screens/home/poster/PosterHomePlain.tsx`: same, after `<PosterStubs>` in the `ticketNight` branch (~l.91), soonest ticket's occurrenceId, only when a ticket there shows a QR: `tickets.map((t) => stubStatusAt(t)).some(ticketQrShown)` exactly as PosterHome.tsx l.99-100 does (both helpers are already imported or importable the same way PosterHome.tsx imports them).
- `src/modules/dancer-app/screens/home/poster/__tests__/afterPartyBox.test.tsx` (new): one test file.

## What to build
0. Write INVENTORY.md first (in the PR branch root of your work notes, not committed into src): every field, state and option the box meets -- the RPC states and reasons below (from admin migration 20261201121024_afterparty_box_v1), the current poster Home ticket states (PosterHome.tsx, PosterHomePlain.tsx, file:line), the party chat card on Nights (PartyChatCard.tsx, read only), list GAPs. Build only after it exists; end with the coverage count (inventory items covered / total) in the PR body.
1. Build the box, CSS, the two mounts and the test per the sections below.

## States and words (approved mockup P1a / P2 / P3; HTML entities in JSX, never raw Unicode)
Date words: `dateParts(party_date).fullWeekday + ' ' + day + ' ' + month` from `screens/nights/nightsDates.ts` (e.g. "Saturday 5 December").
- `none` (P1a): kick "Pre-party or after-party?"; h4 "Find your crew for <date>"; ol.steps: "1 Join the <City> group" / "2 The chat opens when 7 dancers join" / "3 Plan where to go, together"; button "Join <City> group" -> join RPC; disabled + "Joining&hellip;" while sending (no double join). Join ok -> show returned state. Join fails (network/ok:false) -> box stays, red line "Could not join. Try again." button re-enabled.
- `in` / `in_other_city` (P2): stamp span.in "You&rsquo;re in"; h4 "<City> group &middot; <date>" (city_name from RPC = the joined city); p "The group chat opens when 7 dancers have joined. We&rsquo;ll email you when it does."
- `open` (P3): kick "After-party"; h4 "<City> group is open" (NO head count, NO quote); button "Open the chat" -> navigate `/app/party-chat/<chat_id>`; unread badge span.ub with `aria-label="<n> new messages"` when unread > 0 and not muted, via `fetchPartyUnread` + `UNREAD_KEY` from `screens/nights/partyChatApi.ts` (same query as PartyChatCard.tsx l.27-33, 99 -> "99+").
- `closed`, `hidden`, `ok:false`, RPC error, loading: render NOTHING (ticket stays; no spinner, no layout jump beyond the box appearing).
- useQuery key `['party-box', occurrenceId, userId]`, retry false, staleTime 30_000; on join success `setQueryData`.

## CSS (from the approved mockup; replace `.B` with the scoped prefix; colours via the existing poster tokens in posterHome.css -- grep `--b-red|--b-ink` there, reuse, do not invent)
```
.ap{margin:18px 16px 0;border:2px dashed var(--b-ink);border-radius:4px;padding:12px 14px 14px;background:rgba(255,250,240,.7);position:relative}
.ap .kick{display:block;margin-bottom:6px}
.ap h4{font-size:22px;font-weight:800;letter-spacing:-.03em;line-height:1.05}
.ap p{font-size:14px;font-weight:500;line-height:1.35;margin-top:6px}
.ap .steps{list-style:none;margin-top:8px;display:grid;gap:6px;font-size:14.5px;font-weight:600}
.ap .steps li{display:flex;gap:8px;align-items:center}
.ap .steps b{width:24px;height:24px;border-radius:50%;border:2px solid var(--b-red);color:var(--b-red);display:grid;place-items:center;font-size:13px;flex:none}
.ap .btn{margin-top:10px;width:100%}
.ap .in{display:inline-block;transform:rotate(-4deg);border:3px solid var(--b-red);color:var(--b-red);font-weight:800;font-size:18px;padding:2px 10px;border-radius:6px}
.ap .ub{position:absolute;top:10px;right:10px;min-width:24px;height:24px;border-radius:12px;background:var(--b-red);color:#fff;font:800 12px/24px "Bricolage Grotesque";text-align:center;padding:0 6px}
```
Tap targets px (html font-size ~13.5px on phones): button min-height 46px.

## Tests (table-driven)
Every state x {PosterHome, PosterHomePlain}; flag off (either flag) = no RPC call and nothing rendered; occurrenceId null and undefined = no RPC; join success/fail/ok:false; double tap sends one join; unread badge 0 / 4 / muted / 120->99+; open button navigates; review nit N2: one assertion that the order-poll path (`useTicketCard.ts` ~l.93 `...t` spread) keeps occurrenceId.

## Do not touch
supabase/**, workflows, scripts/**, .env*, PartyChatCard.tsx, nights/**. Dancer-area isolation: all files inside src/modules/dancer-app -- keep it so.

## Done when
`npx vitest run src/modules/dancer-app/screens/home src/modules/dancer-app/screens/tickets` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; `node scripts/check-dancer-area-isolation.mjs`; PR body from template, title `feat(dancer-app): after-party box under the Home ticket (flag VITE_ENABLE_PARTY_BOX off)`.
