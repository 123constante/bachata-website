# BRIEF: Bachata this weekend page (website)

Owner idea: "Draw Bachata this weekend page for Google ranking." Owner approved Look 1 "Day blocks" and the SMALLER plan (2026-12-10). Never run `gh api`; read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:docs/briefs/BRIEF-weekend-page.md`.

Size: 5 files, 330 lines

## Build (max 5 files, about 250 lines, ONE PR, NO feature flag)
1. `app/routes/bachata-this-weekend.tsx`: copy `app/routes/bachata-weekday.tsx` (loader, ISR headers, meta via the same seo-input pattern, InitialVisiblePageTransition, RouteOwnsHeadContext). Window = `SEO_LANDING_WINDOWS.guide` (7 days) so the loader and page share one react-query key. Do NOT add a new window.
2. `app/routes.ts`: `route("bachata-this-weekend-london", "routes/bachata-this-weekend.tsx", { id: "bachata-this-weekend" })`.
3. `src/pages/seo/BachataWeekend.tsx`: model on `src/pages/seo/BachataWeekday.tsx` (reuse `fmt`, `ItemListJsonLd`, `eventHref`, `serialiseJsonLd`, `useLondonToday`, `useSeoLandingEvents`, `GlobalLayout showSubheader={false}`, no breadcrumbs). Export a `weekendSeoInput()` like `weekdaySeoInput`.
4. `app/routes/sitemap.tsx`: one entry, no hand-written lastmod.
5. Test file `src/pages/seo/__tests__/BachataWeekend.test.ts(x)` (see Tests below). Inbound links (weekday page, Tonight, footer) are a SEPARATE follow-up PR: do not touch them here.

## Rules (day-only, no clock rules)
- Days shown by London day key from `useLondonToday(serverTodayKey)`: Mon-Thu = coming Fri, Sat, Sun. Fri = Fri, Sat, Sun. Sat = Sat, Sun. Sun = Sun only. Monday after = next Fri-Sun (so Monday is Mon-Thu case). NO "started within 3 hours" rule: a day shows all its events.
- Group by day with `instance_date ?? wallClockDateKey(occurrence_starts_at)`; sort by start time; dedupe by `event_id` + that date (NOT event_id alone: a festival shows on each day). Cancelled already dropped upstream. Cap 30 rows total.
- Row: name (bold), then `location · time`. Time = wall clock as stored via `formatWallClockLocalIntl` (hour:minute only; never `new Date(iso)`). No location: show time only. No flyer, price, ticket button, filters.
- Day heading: full weekday name + day + month e.g. "Friday 11 Dec" plus small "(N events)" (singular "(1 event)").
- Empty day: "Nothing listed for {Weekday} yet. See Tonight or all parties." with links to `/tonight` and `/parties`. Never "nothing coming up". Whole weekend empty: same copy block plus links to the weekday pages.
- Title "Bachata this weekend in London | Classes & Socials", H1 "Bachata this weekend in London", one intro line: "Every bachata class, social and party in London from Friday to Sunday. Tap one to see the details." Canonical via meta like the weekday route. NOT noindex. JSON-LD ItemList like weekday page.
- Footer block: "Other nights" 2-col links (Tonight, weekday pages, All parties) + links to /classes and /learn-bachata-london.
- Entities in JSX: `&mdash;`, `&middot;`, `&rsquo;`, `&amp;`. Files over 2 KB via `scripts/safe-write.py` / `safe-edit.py`.

## Look (exact CSS from the approved mockup, mobile 390px, black theme)
- H1: font-size 24px, weight 900, letter-spacing -.02em, line-height 1.15, margin 0.
- Intro: margin 6px 0 0; 14px; colour #aaa; line-height 1.35.
- Day H2: margin 18px 0 8px; 17px; weight 700. `small`: weight 400, colour #aaa, 13px.
- Row (a Link): display block; border 1px solid #333; radius 6px; padding 10px 12px; margin-top 8px; background #121212; colour #fff; no underline. Name: block 15px bold. Second line: block 12px, colour #aaa, margin-top 3px; time in amber #ffa500, weight 700, normal style.
- Footer: margin-top 18px; border-top 1px solid #333; padding-top 12px; 13px; colour #aaa. Other-nights grid: 2 columns, gap 6px, margin-top 8px; each cell border 1px solid #333, radius 6px, padding 8px, centred, 13px, weight 600 (min height 44px tap).
- Use the site's existing theme tokens where they equal these values; otherwise explicit px (phone html font-size is about 13.5px: no rem sizes).

## Tests and proof (every item)
- Table-driven vitest: each weekday (Mon..Sun) with fixed London dates gives the right days; recurring weekly class shows once per day; same event_id on Fri+Sat shows twice; cancelled never shows; no-venue row; empty day; whole weekend empty; 31+ events capped at 30; BST: 19:30 stays 19:30.
- Run every CI step that applies (`npm run lint`, unit tests, `check:*` that apply, `pre-ship`). PR body "Verified on real data" block: prod shape survey 2026-12-10 (next 4 days london-gb: 12 rows, 0 null venue/time, 0 cancelled). Honest "Not verified" for the browser walk (lead walks it on Dell at 390x844).
- Branch must NOT start with `claude/` for a Vercel preview.
