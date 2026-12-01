# REVIEW: website PR #2678 r1 (after-party 7-day picker mounted on Nights, flag VITE_ENABLE_PARTY_WEEK off, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2678-r1` from origin/main. Docs only: write `docs/review/2678-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 150 lines (the review doc).
Design: spec = the build brief below (approved mockup cases N1 + N2). No design work.

## What to review
`git fetch origin claude/party-week-nights && git diff origin/main...FETCH_HEAD` (src/modules/dancer-app/screens/nights/: NightsScreen.tsx, NightsOff.tsx, PartyWeekPicker.tsx, partyWeekPickerLazy.ts, __tests__/partyWeekMount.test.tsx, __tests__/partyWeekPicker.test.tsx). Build brief: `git fetch origin brief/party-week-nights && git show FETCH_HEAD:docs/briefs/BRIEF-party-week-W2a-nights.md`. Put the PR head sha in the doc as `head <sha>`.

DB contract (read only): admin repo migration `supabase/migrations/20261201144611_afterparty_week_v1.sql` in 123constante/bachata-admin-11april (get_party_week_v1, register date-aware, leave_party_date_v1). Supabase connector is read-only: SELECT only, never a write.

Depth: QUICK + SAVES (screen mount; the picker's join/leave saves were reviewed in 2675-r1/r2, only the busy-disable changes them here). Check:
1. Flag OFF: NightsScreen and NightsOff render PartyChatCard exactly as main (same condition PARTY_CHAT_ENABLED, same Suspense), picker module never loaded, no get_party_week_v1 call.
2. Flag ON: picker replaces PartyChatCard on both screens (never both); lazy import goes through partyWeekPickerLazy.ts only.
3. ticketDates: only upcoming nights with 1+ tickets in byNight; null dates dropped; date format matches what PartyWeekPicker compares (d.date from get_party_week_v1, YYYY-MM-DD London); empty when NIGHTS_TICKET_QR is off. No new fetch; no render loop (new array every render passed as prop: check the picker does not use it in an effect dependency that refetches or resets state).
4. Busy disable: all 7 day buttons disabled while join or leave is sending, re-enabled after success AND after failure (network error, ok:false); selection cannot move mid-send; join/leave buttons unchanged.
5. U+2019 nits: no raw non-ASCII punctuation left in the changed files (escapes or HTML entities only).
6. Tests would fail if each rule above broke (flag on/off x both screens; busy disable). Files stay inside src/modules/dancer-app (dancer-area isolation guard). No change outside the brief's files; nothing under screens/home.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
