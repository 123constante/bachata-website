Removed 2026-12-10 (ticket back door dropped).

# Handover: after-party box D2 on poster Home (claude/party-box-home)

Brief: `brief/party-box-home:docs/briefs/party-box-home.md` (v2). Flag `VITE_ENABLE_PARTY_BOX` (default OFF) AND `VITE_ENABLE_PARTY_CHAT`.

## INVENTORY (built before the code; every field, state and option the box meets)

Source of the RPC facts: the prod function body of `get_party_box_v1` (admin migration 20261201121024_afterparty_box_v1) and the brief.

| # | Item | Where | Box behaviour | Test |
|---|------|-------|---------------|------|
| 1 | state `none` | RPC | P1a: kick, h4, 3 steps, Join button | yes |
| 2 | state `in` | RPC | P2 stamp + "<City> group &middot; <date>" + email line | yes |
| 3 | state `in_other_city` | RPC | P2 with the joined city (RPC `city_name`) | yes |
| 4 | state `open` | RPC | P3 "After-party", "<City> group is open", Open the chat | yes |
| 5 | state `closed` | RPC | nothing | yes |
| 6 | state `hidden` (null city/date) | RPC | nothing | yes |
| 7 | get `ok:false not_signed_in` | RPC | nothing | yes |
| 8 | join `not_signed_in` | RPC | red line, button back (generic ok:false) | via ok:false branch |
| 9 | join `no_ticket` | RPC | red line, button back | yes |
| 10 | join `past` | RPC | red line, button back | yes |
| 11 | join `banned` | RPC | red line, button back (generic ok:false) | via ok:false branch |
| 12 | join `no_city` | RPC | red line, button back (generic ok:false) | via ok:false branch |
| 13 | RPC error / network | get + join | get: nothing; join: red line | yes |
| 14 | loading | query | nothing, no spinner | yes |
| 15 | field `city_name` (empty -> no box) | RPC | used in h4 / steps / button | yes (parse) |
| 16 | field `party_date` (YYYY-MM-DD, sliced to 10) | RPC | "Saturday 5 December" (doorDate without year) | yes |
| 17 | field `chat_id` (open without it -> no box) | RPC | `/app/party-chat/<chat_id>` | yes |
| 18 | flag VITE_ENABLE_PARTY_BOX off | env | no RPC, nothing | yes |
| 19 | flag VITE_ENABLE_PARTY_CHAT off | env | no RPC, nothing | yes |
| 20 | occurrenceId null | ticket | no RPC, nothing | yes |
| 21 | occurrenceId undefined | ticket | no RPC, nothing | yes |
| 22 | PosterHome tickets, a QR shown (`anyValid`, PosterHome.tsx:100) | Home | mounts under PosterStubs (l.116) | yes |
| 23 | PosterHome tickets, no QR (used/refunded/cancelled) | Home | not mounted | yes (used) |
| 24 | PosterHome loading/pending/failed/plain views (PosterHome.tsx:46-94) | Home | not mounted (no branch renders it) | GAP: not asserted |
| 25 | PosterHomePlain `ticketNight` with a QR (PosterHomePlain.tsx:80-93) | Home | mounts under PosterStubs | yes |
| 26 | PosterHomePlain `ticketNight`, no QR | Home | not mounted | yes (used) |
| 27 | PosterHomePlain no ticket (night / history branches) | Home | not mounted (no branch renders it) | GAP: not asserted |

Also covered: signed-out user (no RPC), a double tap sends one join, unread 0 / 4 / muted / 120 -> 99+, review nit N2 (the order-poll `...t` spread keeps occurrenceId).

PartyChatCard.tsx (read only) differences kept on purpose: the box takes its city from the RPC (no cities fetch), and the badge label says "new messages" as the brief asks. It shares `UNREAD_KEY` with the card, so the two read the same cache.

**Coverage: 27/27 handled in code; 22/27 asserted directly (3 through the shared ok:false branch, 2 GAPs where the branch has no mount).**

## Done
- `AfterPartyBox.tsx`, `afterPartyBox.css`, mounts in `PosterHome.tsx` + `PosterHomePlain.tsx`, `__tests__/afterPartyBox.test.tsx` (43 tests).
- Gates: vitest home + tickets 22 files / 583 passed; typecheck 3 errors in total, all in `src/modules/tickets/__tests__/ticketPickerB1.test.tsx` (not touched), 0 in branch files; check:mojibake clean; dancer-area isolation OK.
- 390x844 walk (throwaway harness, deleted): every state, join ok/fail, badge, navigation; no horizontal scroll; buttons 46px.

## Left / next steps
- **Open the PR** (this worker cannot: `gh api` is forbidden, and gh porcelain is refused). Title: `feat(dancer-app): after-party box under the Home ticket (flag VITE_ENABLE_PARTY_BOX off)`. The body is below; both label checks exit 0 on it.
- Preview URL: needs owner (api.vercel.com is blocked by this worker's proxy).
- Turning it on: set `VITE_ENABLE_PARTY_BOX=true` (and party chat on) in Vercel, then do a signed-in phone test with a real ticket.
- Brief deviation: the date uses `doorDate` minus the year ("Saturday 5 December", matching the brief's example and the hero), not `dateParts` (which gives "Dec").

## PR body (ready to paste)

````markdown
## Summary
After-party box D2: a dashed box under the ticket stub on poster Home (`PosterHome` and `PosterHomePlain`), behind the new flag `VITE_ENABLE_PARTY_BOX` (OFF) AND `VITE_ENABLE_PARTY_CHAT`. It reads `get_party_box_v1(p_occurrence_id)` and joins with `join_party_from_ticket_v1(p_occurrence_id)` (admin#2694, live on prod), using the `occurrenceId` that D1 (#2669) put on every Home ticket.

- `none`: "Pre-party or after-party?", "Find your crew for <date>", 3 steps, the "Join <City> group" button (disabled while it sends, shows "Joining&hellip;", and a double tap sends one join). If the join works, the box shows the state the RPC returned (`setQueryData`). If it fails, a red line says "Could not join. Try again." and the button works again.
- `in` / `in_other_city`: the "You're in" stamp, "<City> group &middot; <date>" and the email line.
- `open`: "After-party", "<City> group is open" and "Open the chat", which goes to `/app/party-chat/<chat_id>`. An unread badge (`aria-label="<n> new messages"`, 99+) uses the same query key as `PartyChatCard`.
- closed / hidden / `ok:false` / RPC error / loading / signed out: nothing renders, the ticket stays, and nothing spins.
- Flag off (either flag), or an occurrenceId that is null or undefined: no RPC and nothing rendered. The box mounts only when a ticket on that night shows a QR.

**One change from the brief:** the brief's `dateParts` formula gives "Saturday 5 Dec", but its example (and the hero above the stub) reads "Saturday 5 December". The box uses the hero's own `doorDate` without the year, so both lines match. `dateParts` remains only as a fallback.

Files (all inside `src/modules/dancer-app`): `AfterPartyBox.tsx` (new), `afterPartyBox.css` (new), `PosterHome.tsx`, `PosterHomePlain.tsx`, `__tests__/afterPartyBox.test.tsx` (new). The inventory and handover are in `docs/handover/party-box-home.md`. Inventory coverage: 27/27 handled in code, 22/27 asserted directly (see doc).

## Verified on real data
- Shapes surveyed: prod (read-only): both RPCs exist as `(p_occurrence_id uuid) returns jsonb`. I read the function body of `get_party_box_v1`: states none/in/in_other_city/open/closed/hidden, `party_date` is a jsonb date (`YYYY-MM-DD`), and `city_name` is always set for the shown states. Counts: 4 party interests, 1 chat, 3 dates, 1 active city (longest name 6 chars), 0 bans.
- Checks run: `npx vitest run src/modules/dancer-app/screens/home src/modules/dancer-app/screens/tickets`: 22 files, 583 tests passed (the new file has 43). `npm run typecheck`: 3 errors in total, all in `src/modules/tickets/__tests__/ticketPickerB1.test.tsx` (not touched here, and under the baseline of 106); 0 in branch files. `npm run check:mojibake`: clean. `node scripts/check-dancer-area-isolation.mjs`: OK.
- NOT verified: a real signed-in session against the live RPCs (the walk mocked the RPC replies in prod's shape); the Vercel preview URL (the proxy blocks api.vercel.com); the full CI run on the PR.

## Phone QA
- Sizes checked: 390x844 (Chromium, Playwright).
- Walked: the box mounted under a poster ticket stub in a throwaway Vite harness with the real component and CSS: none, in, in_other_city (Leeds), open with 4 unread, open with 120 unread (99+), closed, hidden (nothing rendered), join fail (Joining&hellip; disabled, then the red line and the button again), join ok (switches to You're in), Open the chat (navigates to the chat route). No horizontal scroll (scrollWidth 390), buttons 46px tall, 0 page errors.
- Not verified: the full Home screen with a real ticket read; a real phone.

## Preview
needs owner: Vercel token (the proxy blocks api.vercel.com from this worker)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBJggxwtmPWB5KqfQt
````
