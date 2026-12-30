Festivals now go into calendars and Google's data as whole days, from the first day to the last, never a clock time. A festival with no start or end time still has its dates. Other event types are unchanged.

Preview: https://bachata-website-git-claude-festival-whole-day-123constante.vercel.app (address built from the branch name; not opened, this sandbox cannot reach it)

**What changed**
- One helper, `festivalWholeDayRange` (`src/lib/time/wallClock.ts`), built on `allDayDateRange`. It feeds the Google, Outlook and .ics links and the JSON-LD on the festival page, and the festival rows of `/api/ics/calendar`.
- **The last day is the last programme day.** Most festivals end with a party after midnight, so the stored end falls on the morning after. Reading that end would add a day.
- The feed row has no programme days, so the feed reads each festival's days from the reader the festival page uses (one extra read per festival; 7 today). If that read fails, an end before 08:00 counts as the night before.
- Festival page: no first day means no calendar links and no JSON-LD date (before, a blank `startDate`). With no programme and no time, the night's own date is used, which also dates the top of the page.
- Explore: an untimed festival groups under `occurrence_date` when the search sends it. **It does not send it yet** (see below).

**Where the days come from:** page: `get_public_festival_detail_v2` `local_start` / `local_end` (first and last programme day, else the night's date). Feed: the same, else `occurrence_date` and `ends_at`.

**Needed before the database lets a festival have no start time (not in this PR)**
- `get_public_events_list_v2` skips rows with no start (`wall_start IS NOT NULL`), so an untimed festival would vanish from the .ics feed and the embed widget.
- `search_public_v8` skips a live event with no start and sends no date, so it would vanish from search and Explore. It needs to send `occurrence_date`.
- `src/lib/buildEventListJsonLd.ts` (home page list for Google): skips a row with no start, and still gives timed festivals a clock time.
- `src/components/calendar/calendarUtils.ts` (protected file): shows "TBA" as the time when there is no start and `has_timed_session` is not `false`.
- `app/lib/ogCardRender.ts`: the event share card loses its date line. `src/lib/searchEventSubtitle.ts`: the search row shows the city only.
- `src/pages/DJProfile.tsx` files the festival under past gigs; `src/modules/person-page/template/model.ts` drops it from upcoming classes.
- `src/components/seo/LiveEventsSection.tsx`: ungrouped lists show no date text.
- Read and fine: festivals page (uses the date first), organiser page (falls back to `instance_date`), embed widget rows (date from `occurrence_date`), festival tickets page (no longer gets a midnight start).

**Six situations**

| Situation | Result |
|---|---|
| Signed out | everything below was checked signed out; the links do not read the account |
| No signal | n/a, links are built from data on the page |
| Reload or Back | server and browser JSON-LD identical on 4 real festivals; no hydration mismatch in the console |
| Second save | n/a, nothing is saved |
| Account type | n/a, same for everyone |
| Off or not loaded | no first day: no link, no date, never "Invalid Date" (tested); ended festival: no calendar button, as today |

**CI steps run in the cloud sandbox**

| Step | Result |
|---|---|
| Unit (`vitest run`) | 48,525 passed, 17 failed, 20 skipped. The same 5 files fail on a clean `main`: 12 live-database tests (no keys here) and 5 `integrityCouldNotRun` |
| tsc (`tsconfig.app.json` and `-p .`), knip, hook lint, dancer isolation, mojibake, integrity, legacy tables and program reads, image widths, plan hygiene, entry point, chunk cycles, build | pass |
| `check:images`, `lint:architecture`, `check:rpc-typing`, `check:wallclock-brand`, `check:p3-refusal-reasons`, `check:onboarding-write-doors` | fail the same way on a clean `main`; no file of this PR is named |
| `check:bundle-budget`, `check:first-load-requests`, `check:lazy-route-css` | fail or cannot run here (cannot read `vite.config.ts`; no prerendered page; lazy CSS list, no festival file). Not compared with `main`. **Page weight was not measured** |
| Phone, e2e, SEO, Lighthouse and share-image suites | not run here; left to CI |

## Verified on real data
- Shapes surveyed: read-only on 2026-12-30: 20 festivals (7 live, 8 ended, 2 draft, 3 archived), one night each. Of the 15 public ones, 1 to 6 days long, 4 time zones, spans over a year end, a month end and both clock changes; 10 end on the morning after the last day. 5 of the 20 have no stored start and 2 of those no stored end; all 15 public ones still have programme days.
- Checks run: `/api/ics/calendar` on real data: all 7 live festivals are whole days matching their programme; 305 other entries keep clock times. Page links, JSON-LD and the downloaded .ics on 3 live festivals (1, 3 and 4 days) and 1 ended. `tests/festivalWholeDay.test.ts`: 46 tests, 40 of them fail on the old code and the 6 "unchanged" ones pass on both.
- NOT verified: a real festival with no start time on a public page (none exists; tested with made-up rows). Adding the event inside Google, Outlook or Apple Calendar. The Outlook link's `allday=true` with the day-after end is Outlook's usual form, not tried live.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: browser walk on real data, signed out: 4 festival pages, the "Save event" sheet and its .ics download on 3, and search results. No sideways spill at either size on the festival pages.
- Not verified: a real phone, the phone suite, the Explore screen in a browser, and the festival page on its `/event/` address.
