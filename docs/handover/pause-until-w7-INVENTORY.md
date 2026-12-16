# pause-until W7 inventory: every date on the paused public page

Base: origin/main ebfe3ed. Page: `/event/:id` for a series with `lifecycle_status = 'paused'`
(resolves to its LAST PAST night; `pageModel.page.isPaused`, `pageModel.page.backOn` from
`src/modules/event-page/buildEventPageModel.ts:147-148`).

| # | Place | file:line (on this branch) | Date shown today | In scope? |
|---|---|---|---|---|
| 1 | Hero date tile | `src/modules/event-page/bento/BentoPage.tsx:575-582` -> `bento/blocks/DateBlock.tsx` | last past night (e.g. WEDNESDAY 9 DECEMBER) | **YES** - now shows back-on date (flag on, paused, back-on today or later) |
| 2 | Paused banner second line | `src/modules/event-page/bento/BentoPage.tsx:808-812` -> `bento/EventPausedBanner.tsx` (`backOnLongLabel`) | "Back on Wed 20 Jan 2027." | No change (already the back-on date, W5); the tile now reuses the same validity rule |
| 3 | Dates block / weeks ladder | `src/modules/event-page/bento/BentoPage.tsx:477` (`hidden.add('dates')` when paused) | hidden | No (not rendered) |
| 4 | Cover block date label | `src/modules/event-page/bento/BentoPage.tsx:568` (`pageModel.schedule.shortDateLabel`) | last past night | GAP - not in brief |
| 5 | Share subtitle (bar + quick row) | `src/modules/event-page/bento/BentoPage.tsx:310-311` (`pageModel.schedule.dateLabel`) | last past night | GAP - not in brief |
| 6 | JSON-LD startDate/endDate | `src/modules/event-page/bento/BentoPage.tsx:687-711` | last past night (paused policy: no Event node, see `src/lib/seo/eventPageSeoPolicy`) | No (SEO policy owns it) |
| 7 | Meta / og tags | route head (`app/` framework route; BentoPage:330-375 explains no useSeo) | per SEO policy | No |
| 8 | Add-to-calendar | `src/modules/event-page/bento/BentoPage.tsx:581` (tile onClick is `undefined` when `over`), `:1001` chooser | not reachable: a paused page's night is past, so the tile is not clickable | No (unchanged; tile stays non-clickable) |

GAPs: #4 cover date label and #5 share subtitle still name the last past night on a paused page.
Not in this brief's 4 files; flag for a later slice if the owner wants them to agree with the banner.

Coverage: 8 places found, 1 changed (#1), 1 already correct (#2), 4 out of scope by policy or not rendered (#3, #6, #7, #8), 2 GAPs (#4, #5).
