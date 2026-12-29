The new venues page, on real data, at `/venues` and `/city/:slug/venues`. Fix-of #3862. **Keep as a draft:** part 2 (SEO, server render, London redirect) follows on this branch.

**Waits on the admin job.** Production does not send `week_events` yet (0 of 69 rows, read 2026-12-28). Until it does, each venue shows its one next event, so most dates look emptier than they are.

**For the owner**
- The approved screen moved into the app unchanged, except for the additions below. Before the pinned-strip fix, every screenshot at 390 and 320 matched the drawing outside the animated site header.
- **Pinned date strip:** the drawing has no Organisers / Venues / Community row. On the site that row covered the strip, so the strip now sits under it.
- **Walk line:** an airport's minutes are not a walk ("45 minutes walk to Budapest"), so those 3 venues have no walk line.
- **Tell us form:** its boxes were 33px high; they are 44px on this page.
- No signal now says "Couldn't load venues." with Try again.
- **Lost until part 2:** the breadcrumb data for search engines. The drawn screen hides the site's breadcrumb bar, which carried it.
- Over the brief's 10 files: the extra ones are a page test, the golden page, three old tests and one type import in the drawing's data.

**Tests changed**
- `venuesLondon.bytes.test.tsx`: golden page regenerated on purpose for the new page.
- `bristolPolish.matrix`, `huntW3Lists`: checks of the old page's words now check the same facts on the new page (city name, empty note, no areas outside London).
- `navV3Offsets`: the header-offset check follows the styles to `venues.css`.

**Taps**

| Button | Destination | Prototype / OLD |
|---|---|---|
| Home icon | `/` | prototype |
| what's on tonight | `/tonight`, or `/city/<slug>/tonight` | prototype |
| Area chip | filters in place (`?area=`) | prototype |
| Date, also when pinned | filters in place (`?date=`) | prototype |
| Clear | drops both | prototype |
| Venue card, quiet venue row | `/venue-entity/<slug or id>` | prototype |
| Show more venues | shows 10 more in place | prototype |
| Quiet venues | opens the list in place | prototype |
| Try again | loads again | prototype |
| Tell us, Send my details | the site's listing form, in place | prototype |
| Dancers, DJs, Organisers | `/dancers`, `/djs`, `/organisers` (only while the organisers directory is on) | prototype |
| Teachers, Vendors, Video | `/teachers`, `/vendors`, `/videographers` | prototype |

**CI steps run in the cloud sandbox**

| Step | Result |
|---|---|
| Unit (`test:unit`, 4 parts) | 47,532 passed, 17 failed: 12 live-database tests (no keys here) and 5 `integrityCouldNotRun` (also fail on main) |
| Slow unit group, tsc, knip, hook lint, integrity, dancer isolation, mojibake, build | pass |
| `check:images`, `lint:architecture`, `check:rpc-typing`, `check:wallclock-brand`, `check:p3-refusal-reasons` | fail, and fail on main too; no file of this PR is named |
| `test:e2e` | 147 passed, 8 failed; the same 8 fail on main (ambassador queue, sign-up photo, account settings) |
| `test:e2e:p3` | 138 passed, 23 failed: ticket door scanner, organiser sign-up and page screens. **Not compared with main**; no venues code there |
| Phone suite | 279 passed, 111 failed. The six specs nearest this change were compared at 390 and fail on the same 18 as main. The other failures are organiser, invite and nationality-flag screens, **not compared with main** |

## Verified on real data
- Shapes surveyed: read-only counts on production, 2026-12-28. 69 venues: 63 London, 6 in 5 other cities; 41 with no next event, 18 with one more than 7 days away, none in the past; 1 no photo, 2 no station, 3 station without minutes, 3 airport, 0 no postcode; longest names 42 and 49 letters.
- Checks run: 55 tests over those shapes plus the ones production lacks today (two events one day, festival days, untimed, started before midnight, no postcode, missing `week_events`); browser walk with 36 rows copied from production.
- NOT verified: `week_events` from the real server (not live yet); the page against the live database; real venue photos; the form's real send; whether the organiser-area browser failures also happen on main; PR checks on GitHub (not readable from this run).

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: list, Show more, Quiet venues, venue and Back (same position in all runs after the fix), date tap on the pinned strip, area plus date and reload, tonight, failed and Try again, Birmingham, Bristol with the Tell us form; both ways the site can serve `/venues`. No sideways spill, all taps at least 44px.
- Not verified: a real phone, iOS Safari
