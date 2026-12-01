# REVIEW: website PR #2679 r1 (after-party 7-day picker mounted on Home, flag VITE_ENABLE_PARTY_WEEK off, Sonnet build)

Repo 123constante/bachata-website. Review branch `claude/review-2679-r1` from origin/main. Docs only: write `docs/review/2679-r1.md` there. Never edit the PR branch, never merge or approve. Never run `gh api`.

Size: 1 file, under 150 lines (the review doc).
Design: spec = the build brief below (approved mockup cases H1-H4). No design work.

## What to review
`git fetch origin claude/party-week-home && git diff origin/main...FETCH_HEAD` (src/modules/dancer-app/screens/home/poster/: PosterHome.tsx, PosterHomePlain.tsx, __tests__/PosterHome.test.tsx, __tests__/PosterHomePlain.test.tsx). Build brief: `git fetch origin brief/party-week-home && git show FETCH_HEAD:docs/briefs/BRIEF-party-week-W2b-home.md`. Put the PR head sha in the doc as `head <sha>`.

Picker itself (src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx, partyWeekPickerLazy.ts) is on main, reviewed in 2675-r1/r2 and 2678-r1; check only how Home uses it (props, where="home" behaviour: the picker returns null on Home when the week RPC fails).

DB contract (read only): admin repo migration `supabase/migrations/20261201144611_afterparty_week_v1.sql` in 123constante/bachata-admin-11april. Supabase connector is read-only: SELECT only, never a write.

Depth: QUICK + SAVES (screen mount; no new save path). Check:
1. Flag OFF: PosterHome and PosterHomePlain render AfterPartyBox exactly as main (same conditions, same place); picker module never loaded; no get_party_week_v1 call.
2. Flag ON, PosterHome: picker replaces AfterPartyBox under the stub only when a shown ticket has QR (anyValid); never both; none for refunded/cancelled-only orders or non-ticket views.
3. Flag ON, PosterHomePlain: AfterPartyBox gone; exactly ONE picker right after {top} in every non-loading state (ticket night, planned night, history, brand new, history error, top=null), none while loading; layout order with rate box and nudge sensible.
4. ticketDates/startDate: only QR-shown tickets, YYYY-MM-DD only, de-duplicated; startDate = ticket night date or null; same format the picker compares (London YYYY-MM-DD). New array each render: confirm the picker never uses ticketDates/startDate in an effect or query key that refetches or resets the chosen day (startDate in defaultDay is fine only if a user's pick survives re-render).
5. No raw non-ASCII punctuation in changed files.
6. Tests would fail if each rule above broke (mutation-check at least: drop the flag branch in each file; drop `!loading`; drop `!partyOn` on the plain AfterPartyBox). Dancer-area isolation guard OK. Nothing outside the 4 files; nothing under screens/nights changed.

Verdict line at top: `## Verdict: PASS` / `## Verdict: PASS WITH NITS` / `## Verdict: BLOCK`.
