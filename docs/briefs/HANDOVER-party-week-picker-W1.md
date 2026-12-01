# HANDOVER: party week picker W1 (dispatch dt_e620fe949e83)

Branch `claude/party-week-picker`. Brief: `brief/party-week-picker:docs/briefs/BRIEF-party-week-picker-W1.md` (sha 8611fa2, checked).

## Done
- `src/modules/dancer-app/screens/nights/partyWeekApi.ts`: `PARTY_WEEK_ENABLED`, `parsePartyWeek`, `fetchPartyWeek`, `joinPartyDate`, `leavePartyDate`, `weekMoved`, `defaultDay` (the start-day rule; it lives here, not in the .tsx, to keep react-refresh lint clean).
- `PartyWeekPicker.tsx` (default export, NOT mounted), `partyWeekPicker.css` (mockup CSS, every rule scoped `.dancer-app[data-look="poster"] .pwk`), `__tests__/partyWeekPicker.test.tsx` (48 tests).

## Left / owner decisions
1. **`src/lib/featureFlags.ts` `partyWeek` line NOT in this PR.** The brief asks for it, but `featureFlags.ts` is not a dancer-area seam, so the CI job `dancer-area-isolation` (unit-tests.yml) goes red on it. Adding a seam is an orchestrator decision. #2671 shipped the `partyBox` line as its own one-file PR; do the same for `partyWeek`:
   `partyWeek:           import.meta.env.VITE_ENABLE_PARTY_WEEK === 'true',` after `partyBox`, with the same two comment lines.
2. **PR not opened.** This worker may not run `gh api` and `gh pr` is refused here. Open it from `claude/party-week-picker` with the title and body below.
3. **No preview URL.** api.vercel.com is blocked by this session's network policy (proxy 403).

## Decisions / GAPs (INVENTORY summary)
- `already_in_city_name`: comes with `ok:true` (checked in prod SQL). The line "You're already in the <City> group that night." is drawn from the REFETCHED week (the day's city differs from the one tapped), not from the reply.
- `ok:false` from get_party_week_v1 (not_signed_in / no_dancer_profile) = hidden (nothing). Transport error or a garbled reply = failure (home: nothing; nights: "Could not load this week." + Try again).
- `fetchActiveCities` returns [] on error, so the picker treats an empty list as "Could not load cities" (own query key `party-week-cities`, retry false).
- `fetchPartyUnread` already clamps at 99, so the badge shows "99+" for >= 99 (exactly 99 also reads 99+).
- Home city button shows while the city list loads or after it failed (the brief: "the home city button still works"); hidden once the list loads without it. Other city list includes the home city as well.
- TIX and unread badges share the top-right corner: unread wins when both apply.
- Unread queries are deduped per chat id.

Coverage: RPC states 5/5 (none/in/open/left/closed), week replies 4/4 (ok, hidden, ok:false, fail), join errors 5/5 (network, unknown, not_today, date_out_of_range, already-in-other-city), leave 4/4 (ok, fail, network, chat_open), mockup cases: start-day 4/4, TIX, unread 4/4, loading, cities fail. Mockup H1-H7 / N1-N2 not individually mapped (the artifact was not readable from this worker).

## Next steps
W2 mounts `<PartyWeekPicker where="home" | "nights" ticketDates startDate />` on Home and Nights.
