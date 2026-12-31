<!-- PR title: feat(cities): guess the visitor city and show what is closest to an empty town (P920) -->
<!-- No PR is open yet: this worker may not use `gh api`, and plain git cannot open one. Open it from claude/cities-s3-web with this body. -->
## Summary
- "/" with no saved city opens the visitor's guessed city when it has events. When it has none, "/" shows the closest cities and festivals. London stays for people within 40 km of it, for crawlers, and after 2 s, an error, a tap or a scroll.
- `/city/<slug>` of a real town with nothing on in 90 days shows the same nearby view, with noindex. Made-up and hidden slugs are still not found.
- The temporary `/guess-check` page is gone. The header and its cache rules stay.

Please read before merging:
- **Nothing new shows on production until `city_nearby_v1` is applied** (admin issue 3907). It was not there on 31 December 2026. Until then "/" is London and `/city/<slug>` is as today, but a visitor with a far guess sees a short loader first.
- **The pages under an empty town now exist too** (`/city/madrid-es/parties` and so on; before, 404), so the bottom menu works there. Those listing pages are not noindex; their files are outside this brief.
- **The nearby lookup runs only when a city's feed is empty**, so a city with events makes no new call and gets the same data.
- **Additions to the drawing's file:** festivals with no distance or position, a town with no position, no "Create free profile" when signed in, lazy flyers, and the wrapper that turns the answer into props.
- **One older test was already red on `main`** (`cfHeaders.test.ts`): it still expected the line from before the guess header was added. It now expects the current line, just as strictly. The `/guess-check` tests went with the page; three `citySwitch` tests got a router around the component, which now reads the address.
- **Not met: "not in the sitemap".** `app/routes/sitemap.tsx` lists `/city/<slug>` for every listed city, and 10 listed cities have nothing on in 90 days. Once the RPC is live those 10 are noindex but still in the sitemap. That file is not in the brief's list, so it is unchanged.
- **A failing lookup answers "not found" for a town that is not listed,** as the brief says ("behaves as today"). After the RPC is live, a short database fault would do that to a real empty town.
- **Leaving for a found city:** if the answer comes within 2 s, the loader stays until that city opens (8 s at most), so London never shows and then jumps. A tap in that moment does nothing.
- **Size:** 14 files and 812 added lines (brief: 800), 371 of them the new test file.
- **Undo:** revert the PR.

## Inventory of the drawing (coverage 5 of 5)
| Case | Where it is now | Checked by |
|---|---|---|
| madrid: closer festival on top, then cities | `/city/madrid-es`, "/" with a Madrid guess | walk, `nearby.test.tsx` |
| mumbai: festival in town | `/city/mumbai-in` | walk |
| quiet: no city has events this week | same view, festivals only | "a festival with no position" test |
| nothing: no cities, no festivals | "/" with a far guess | walk, "nothing anywhere" test |
| london: normal home | "/" and any city with events | walk, "a city with events is unchanged" test |

| Button | Destination |
|---|---|
| City row, city dot | that city, and saves it |
| Festival row, festival dot | `/festival/<id>` |
| Add an event | `/add-events`, or `/start-organiser` while that switch is off |
| Create free profile | sign-up, then back here (`/?nearby=1` for a guessed town) |
| Change city | the city picker |
| Tell us | opens the form here |

## Build rules
1. One busy lock, late reply cannot overwrite: "Tell us: typed words stay after an error, and two taps send once"; "after 2 s it is London, and a late answer changes nothing".
3. Loading, error, offline: "no signal for the view itself: Try again, then it opens"; "the RPC is missing or there is no signal: London, no spinner".
4. Shapes: null positions, nothing anywhere, only cancelled nights, 40 festivals (the most the RPC sends), dates over New Year. Past midnight and over 100 rows: n/a, the RPC sends whole dates and at most 3 cities and 40 festivals.
5. Callers checked: `isRealCitySlug` (home, catchall, city venues, teachers redirect, saved city, CityContext), `CityButton` (home map, map page), `OpenSavedCity` ("/" only).
6. Typed input: kept after a failed send (test above). **Not kept** after leaving or reloading: that is how the shared Tell us form already works everywhere, and it is outside this brief.

## Verified on real data
- Shapes surveyed: read-only on production, 31 December 2026. 376 towns, none hidden: 6 listed with nights in the next 90 days, 10 listed with none, 360 not listed. Of those 360, 355 have a map position and none of the 355 has nights; 5 have no position. 7 festivals, all with a city and a flyer.
- Checks run: the table below, 34 new tests, the walk below, one independent review (8 points: 4 fixed, 4 listed above).
- NOT verified: the real `city_nearby_v1` (not applied; its shape is from the brief); the guess header on a real iPhone with this page; the Vercel or Cloudflare preview (no URL yet, none can be read from here); CI.

| CI job | Step | Result here |
|---|---|---|
| unit-tests | `test:unit` | 48,971 pass, 18 fail in 6 files; the same 18 fail on `main`. 17 need the live database or a setup this sandbox lacks. The 18th is `cfHeaders`, fixed after that run. After the review fixes only the city, home and root route tests were run again: 431 pass |
| unit-tests | dancer isolation | pass |
| typecheck | `tsc --noEmit -p .` | 0 errors |
| typecheck | `check:rpc-typing`, `check:wallclock-brand` | red, no finding in these files |
| knip-guard | `check-knip.mjs` | pass |
| architecture-guard | integrity, legacy tables, legacy RPCs, image widths, mojibake, going RPCs | pass |
| architecture-guard | `lint:architecture`, `check:images`, `check:onboarding-write-doors` | red, no finding left in these files |
| architecture-guard | refusal reasons, plan hygiene, artifact policy, P3 specs, `prove:entry-point` | not run |
| perf-budget | build, `check:chunk-cycles` | pass |
| perf-budget | `check:bundle-budget`, `check:first-load-requests`, `check:lazy-route-css` | cannot pass here; output identical on `main`. Measured by hand (gzip): city home 232.4 to 233.0 KB, "/" 535.9 to 538.8 KB, no Leaflet in either |
| e2e-smoke, phone-qa, seo-check, lighthouse | all | not run |

`scripts/prepush-check.mjs` does not exist.

## Phone QA
- Sizes checked: 390x844 and 320x640, dev build in Chromium with a stand-in server and map tiles blocked
- Walked: Madrid, Mumbai, a city with events and a made-up slug; "/" with a guess in Madrid, near Birmingham, near London and far from everything; slow answer, failed answer and a tap while waiting (all London, no later jump); festival and Back; reload; picker open, Back, pick a city, Back, new visit; another page, reload, then Back; sign-up address, return after a reload, and return in another tab; tap London; Parties, Classes and Tonight in Madrid; Tell us at 320. Nothing spills sideways. The served page for Madrid has noindex and never says "not found".
- Not verified: a real phone, real map tiles and flyers, a finished sign-up, the preview. In dev only, Back from the site's own "Page not found" screen loses all styles, on any city home; that was there before.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBuTTwEJHxMfRt3dN9
