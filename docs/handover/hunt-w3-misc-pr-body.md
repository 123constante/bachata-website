Hunt wave 3: share cancel, Back during a save, profile page views, raffle wording (B30, B58, B65, B73, B74, B75).

## Bugs
- B30 fixed: event page and organiser dashboard share use `shareLink`; a closed sheet copies nothing and counts nothing. Left: the two admin pages (`AdminPeopleWaitingPage`, `AdminTeachersUnclaimedPage`) still copy after a cancel (file cap). No lint ban; a test freezes the list of direct `navigator.share` callers instead.
- B58 fixed in the shared Dancer4 hook (both looks): a save or finish check that lands after Back no longer moves the screen or finishes the flow.
- B65 fixed: `useProfilePageView` on dancer, teacher, DJ, organiser and vendor pages. There is no videographer detail page. Past views cannot be recovered.
- B73 fixed: the banner now says `That night is no longer open. Pick another.`
- B74 fixed: with `VITE_ENABLE_RAFFLE_WIN_EXPIRY` on, the gate says the win runs out after 60 days; off, it only says to keep the link private. Left: the win's own end date (the gate has no signed-out read); check the flag is on in Vercel production; the admin repo and WhatsApp templates were not searched.
- B75 fixed: the fallback wall keys people by profile, else first name plus last initial, and uses each row's own photo. `useWinnersStrip` already lists wins by `winId`, so it is unchanged.

## INVENTORY.md
Screens and saves touched, 9 of 9 covered by a test: event share; organiser dashboard share; question flow Next/Finish save (both looks); five profile pages (view write); winner pick banner; signed-out gate; fallback winners wall.

## Tests changed because they asserted the old behaviour
- `winFixesA`: expected the `just filled` line (B73).
- `teacherWorld.matrix`: "sends nothing" now also allows `record_profile_view_v1` (B65).
- `organiserPage.matrix`: the two team-link cases ignore the new `profile-page` view (B65).

## Verified on real data
- Shapes surveyed: no new database survey; used the brief's read-only findings (profile view rows by type, raffle expiry on in production).
- Checks run: unit suite in 6 shards, typecheck, knip, dancer-area isolation, mojibake, build, chunk cycles; new tests fail on the unfixed code and pass with the fixes.
- NOT verified: real production data or a real phone share sheet; bundle budget, first-load requests and lazy-route CSS could not be measured in this sandbox; no /code-review round; e2e not run.

## Phone QA
- Sizes checked: 390x844 and 320x844, signed-out gate with the expiry switch on, no sideways overflow.
- Walked: /raffle/win/:token signed out, opened "Why sign in?".
- Not verified: the pick banner, question flow Back, share sheet and winners wall in a browser; preview URL (needs owner: Vercel token).
