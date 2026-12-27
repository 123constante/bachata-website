# Hunt leftovers, web 1 (branch `claude/hunt-leftovers-web1`)

The work is finished. The bot opens the PR with a stub, and this session may not call the GitHub API, so the PR text is below. Replace the whole PR body with it, and add the Cloudflare or Vercel preview link the checks post.

tsc run on the final code: 0 errors in branch files.

---

## Summary
- **Night page:** the "No door this night" switch cannot be tapped until that date has been read, so it can never act on a guess. It stays off limits if the read fails. The Flyer and Description chips, and the Tickets chip when it opens the price sheet, are dimmed while the date loads. After a failed read they can be tapped again, and Try again then opens the sheet, as before.
- **Raffle door:** if the account changes while an Admit is in flight, the door checks once more when the admit settles. The check always asks about the code now on screen.
- **Promo code:** "sold out", "not on sale" and "organiser cannot take payments yet" no longer tell the buyer to change or remove a good code. "Ticket sales for this date have ended" now fits a festival day.
- **Privacy page:** names Esri ArcGIS (maps) and Photon (organiser venue name search), with what the code sends. The page date moves to 27 December 2026.

Brief: `docs/briefs/hunt-leftovers-web1.md` on `brief/hunt-leftovers-web1`.

## Notes for review
- **The Venue and Video chips still give no feedback while loading.** They are drawn in `NightPlace.tsx` and `NightVideo.tsx`, outside this brief's file list. Each needs one `disabled` prop. The "This night's price" link is unchanged too: a tap while loading opens its sheet once the date is read.
- Changed test, `RaffleDoor.test.tsx` "sign-in change during Admit": it assumed no request after the old admit settled, which is the bug. It still proves the old reply is not shown, and now also covers the extra check.
- Changed test, `promo.matrix.test.tsx`: the three refusals moved to the "not the code" list, as briefed.
- Changed tests that tapped before the date was read, now impossible by design: `nightNoDoor`, `huntW3B79` (wait for the switch) and `editorSaveFailures` (taps after the failed read). What they check is unchanged. `AccountSliceB` pins the new privacy date.
- Thirteen files, not the brief's nine: those tests, the date bump and the handover.
- `src/lib/legalVersions.ts` is outside the brief's list. Its own comment says to bump it when the page text changes; only the privacy page reads it.
- The privacy text says the browser "may" send the words, because venue search in the browser sits behind `VITE_ENABLE_VENUE_SEARCH_BROWSER` and its live value could not be read.
- /code-review, one round, low: no findings.

## Verified on real data
- Shapes surveyed: production, read-only, counts only. Event format x status x pay at the door x `no_door`: 43 live weekly events with pay at the door (1,976 dates), 1 date with `no_door` on, no empty `no_door` values; 6 live festivals, none with pay at the door; 2 ticket promo codes. Both promo preview functions contain `sold_out` and `organiser_not_onboarded`; `not_on_sale` was not found as text in either.
- Checks run: new tests fail on the unfixed code (13) and pass with the fix; full unit run on the first commit (44,831 pass, 39 fail): 22 failures came from this branch and are fixed; the other 17 are 12 live-database contract tests (no network here) and 5 in `integrityCouldNotRun`, which need a machine where TypeScript is not installed globally. After the fixes, all organiser, ticket and page tests were run again (22,657 pass, 0 fail); tsc 0 errors; knip, dancer-area isolation, mojibake, integrity, legacy tables and legacy program RPCs pass. `lint:architecture` and strict `check:images` are red with the same findings on main. eslint on the changed files: same count as main.
- NOT verified: a real door scan, a real account change during Admit, a real promo refusal at checkout, and which map and search flags are on in production. The e2e-smoke, build, bundle and Lighthouse jobs were not run locally.
## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways.
- Walked: on the first commit, with fake server replies, the weekly night page while the date loads (switch, Flyer and Description dimmed) and after (enabled, Flyer sheet opens); privacy page; raffle door from "I am door staff" to Admitted.
- Not verified: a real phone, the promo refusal lines in a browser, and the account change at the door in a browser (unit tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAHTzZ9sxNH9QJoom9
