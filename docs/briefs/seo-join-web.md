# Brief: feat(join): Poster join card for signed-out visitors, and save where new accounts came from
Brief-version: 2
Branch: claude/seo-join
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR. Continue the existing branch claude/seo-join (head adc46fe8d, already on GitHub, do not restart it from main); merge main first.
Size: 14 files, 400 lines
Design: owner said "build this" 2026-12-26 to design 6 "Poster" = prototype/join-ask/variants/JoinPoster.tsx. That file IS the spec: move its markup into src/components/JoinAsk.tsx with classes and words unchanged.

Never run `gh api` in this repo (it hangs on a permission prompt). Read this brief with git fetch + git show.

## Goal
Signed-out visitors on home, classes, parties and weekday pages see one Poster card that leads to dancer sign-up, and each new account records its first page and outside site.

## What main lacks
- No join card on those pages -- grep: JoinAsk
- Nothing records where a new account came from -- grep: record_signup_source_v1

## Files
- src/components/JoinAsk.tsx
- src/lib/joinAsk.ts (drop the bar/card look switch and unused words)
- src/pages/Index.tsx, src/pages/Classes.tsx, src/pages/Parties.tsx, src/pages/seo/BachataWeekday.tsx (already placed)
- src/lib/signupSource.ts (new)
- src/lib/trackAuthStep.ts and tests/fixtures/auth-funnel-contract.sql
- src/lib/entryReferrer.ts (reuse)
- src/pages/Privacy.tsx (one plain line about the saved page and site)
- the one place that already runs when a session appears
- prototype/ (delete the whole folder)
- tests (new)

## What to build
1. Card: show only when auth is known and there is no user; Close hides it for 30 days (as drawn). Server HTML has no card. Remove the fixed-bar code. Tonight is NOT in this job (another job owns Tonight.tsx).
2. Join free link: /auth?mode=signup&userType=dancer&returnTo=<path>&from=<entry type>&fp=<entry path>&ref=<referrer host>&utm_source=<kept if present>. No new cookie, localStorage or sessionStorage for the source. Check /auth keeps these params through the email-code steps and a reload, and that returnTo lands back on the list.
3. src/lib/signupSource.ts: when a signed-in session appears and the account is under 24 h old, call record_signup_source_v1(p_entry_type, p_entry_path, p_referrer_host, p_utm_source) once per tab; never awaited, never blocks or breaks sign-in; on failure try again at the next app open. Source = the join link params if present, else the first path of this page load (kept in memory only) and referrerHostForTracking(). Types: home, classes, parties, weekday, tonight, auth, account, join, unclaimed, token, event, other. For auth, account, join, unclaimed and token send no path. Path only, never query or hash. Our own hosts (any bachatacalendar.co.uk) are not a referrer. One phone swapping accounts must not give the second person the first one's source.
4. The www redirect from an event subdomain must not replace an outside referrer with our own host; test it.
5. Counts: trackAuthStep with steps join_home, join_classes, join_parties, join_weekday (add join_tonight to the list too), outcome 'shown' once per page view and 'ok' on tap. The admin job adds the same steps to SQL; a refused call is already silent.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: card shows; the source save waits for sign-in
- No signal: card is in the page; save fails quietly and retries at next app open while the account is under 24 h old
- Reload or Back: the link keeps the source while the address is unchanged; dismissed stays dismissed; typed email on /auth kept as today
- Second save: ignored by the database
- Account type: every new account is saved; the card speaks to dancers
- Off or not loaded: no switch; missing function or failed call changes nothing visible

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: 390 and 320 wide, nothing spills / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
