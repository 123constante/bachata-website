# Cities S1, website screens: handover (2026-12-30)

Branch `claude/cities-venue-draw`, PR #3930. Brief: `docs/briefs/cities-venue-build.md` on `brief/cities-venue-build`.

## Done
- Everything in the brief's scope is wired: town search, `town_needed` at sign-up / add / edit, currency from the venue, price lists in any currency, left-aligned result rows, GeoNames credit.
- New shared files in `src/modules/organiser/shared/`: `towns.ts` (search, where a place is), `currencies.ts`, `TownPicks.tsx` (listed towns under a town box), `TownNeeded.tsx` ("Venue saved. It is not public yet.").
- One code review round; 12 of 14 findings fixed (the other two are under Open, 1 and 2).
- tsc run on the final code: 0 errors in branch files (`npx tsc --noEmit -p tsconfig.app.json`; the bare `-p .` misses errors).

## Open
1. `ownerPassesFromStored` (`shared/seriesCommands.ts`) still knows GBP, EUR and USD only, on purpose: the screens behind it (`p3/v2` PriceSheet, PaySheets, TicketsV2, EveryBody, Facts, NightBody, AddDateForm, DateAsks, coursePriceModel, and `new/course/nextrun/teachAgain.ts`) hard-code a pound sign. Other currencies are locked there; "teach again" replaces such a list. Fix: give each the price's own sign, then use `isCurrency`.
2. A signed-in new event is still created as `Europe/London` (`createDraftPayload`), while the venue card says "Event times are Madrid time". Send the zone `venue_save_v3` returns, or have the server set it with the venue.
3. No server call lists towns near a pin, so the town box searches by name.
4. `country_currency` is copied into `currencies.ts` because a browser may not read the table. A new pair there needs a line here.
5. Not run: `npm run pre-ship`, perf budgets, a real save, a real phone, the signed-in venue screens in the running app.
6. The local git hooks did not run on the commits or pushes: `.githooks/*` are not executable in this checkout, so git ignored them.
7. PR title and description: not changed (needs the GitHub API, which the ticket rules out). Title: "Venues and sign-up work in any country". Description: `2026-12-30-cities-venue-build-pr-body.md`, next to this file; it passes both body checks.

## Next
Set the PR title and description, read the PR checks, test on a phone, then items 1 and 2.
