# Brief: Weekend poster PR2: poster look behind the weekendPoster flag (off)
Brief-version: 2
Branch: claude/weekend-poster-pr2-poster
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 4 files, about 380 lines

## Goal
Owner-picked design (mockup, "build this" given 2026-12-10): restyle the live SEO page /bachata-this-weekend-london into the dark poster look, ONLY when `flags.weekendPoster` is true. Flag OFF = today's page byte-for-byte (same markup, same output). Design reference, owner-approved: artifact https://claude.ai/artifact/XKTsT2ZewNgdi57UbSi7ob and its CSS+markup with the flyer data stripped in this repo at docs/briefs/weekend-poster-mockup-ref.txt on branch brief/weekend-poster-pr2-poster (read it first: `git fetch origin brief/weekend-poster-pr2-poster` then `git show FETCH_HEAD:docs/briefs/weekend-poster-mockup-ref.txt`). COPY its CSS values exactly (sizes, colours, clamp/min() values, rotations, grid columns, the 114x142 tile); do not re-interpret them.
This is the owner's explicit exception to the compact design-density rule: poster look wins on this page.

## Background (checked by the orchestrator)
- PR1 (website#2992, merged before this job starts) added `flags.weekendPoster` in src/lib/featureFlags.ts and src/pages/seo/weekendFaq.ts exporting `WEEKEND_FAQS` and `buildWeekendFaqJsonLd()`. Use both. If either is missing on main, STOP and report.
- Live page src/pages/seo/BachataWeekend.tsx (read it fully): hook `useLondonToday(serverTodayKey)`, `useSeoLandingEvents(todayKey, SEO_LANDING_WINDOWS.guide, true)`, `groupWeekend`, `weekendDayKeys`, `dayHeading`, `fmtTime`, `OTHER_NIGHTS`, `ItemListJsonLd`, `GlobalLayout showSubheader={false}`. Keep ALL of those unchanged and reuse them. Title, canonical, description (`weekendSeoInput`) unchanged. Existing tests in src/pages/seo/__tests__/BachataWeekend.test.ts must stay green untouched.
- Data: rows are `CalendarEventRow` (src/integrations/supabase/eventRpcs.ts) with nullable `cover_image_url`. Prod survey (Fri 11 - Sun 13 Dec 2026): 7 rows, all with webp flyers 14-231 KB. `category` is unreliable in prod (a class tagged "party"): NEVER show category, type labels, "recurring", prices or any claim not in the mockup.
- Site header: GlobalLayout renders a sticky header whose height is the CSS variable `--app-header-h` (60px default; see src/components/layout/GlobalLayout.tsx near line 173, `top-[var(--app-header-h,60px)]`).
- Site quirk: the public site sets html font-size about 13.5px on phones, so rem sizes render small. The mockup uses px everywhere: keep px, never rem/Tailwind text sizes inside the poster.
- Flyer pattern to reuse: ClassesTwoDoors Thumb in src/components/seo/classes/ClassesTwoDoors.tsx (lazy <img>, fixed box) and the image-error fallback in src/modules/organiser/p3/parts.tsx lines 26-34 (read both; reuse, do not copy blindly).

## What main lacks
- no poster component for the weekend page exists -- grep: BachataWeekendPoster

## Files
- src/pages/seo/BachataWeekend.tsx
- src/pages/seo/BachataWeekendPoster.tsx (new)
- src/pages/seo/weekendPosterCss.ts (new)
- tests/ssr/weekendPosterSsr.test.tsx (new)

## Step 0: INVENTORY.md first (before building)
Write INVENTORY.md (not committed to the PR; paste its coverage count into the PR body) listing EVERY field, state and option the poster must show, taken from (a) the current live page src/pages/seo/BachataWeekend.tsx and (b) the mockup file, each with file:line cited: h1, intro, day headings, counts, event name, venue, time, link, empty day, whole-weekend empty, Other nights links, More links, JSON-LD. List GAPs (anything on the live page the mockup drops or the mockup adds). End with a coverage count "N of N inventory items built and tested". There is no admin-app equivalent for this public SEO page: say so.

## What to build
1. `weekendPosterCss.ts`: `export const WEEKEND_POSTER_CSS: string` = the mockup's CSS, every selector prefixed with `.wkp ` (page wrapper class) so nothing leaks into the app; `:root` variables become variables on `.wkp`; drop the mockup-only rules (`.mock`, `body`, `html`, the faux `.top` header, `.page` max-width wrapper). Keep: hero, h1 spans (.a/.b/.c), .intro, .rail/.days (sticky day bar), .day/h2/.n/.w/.cnt, .ev/.pin/.tile/.time/h3/.venue/.go, .none, .allnone, .faq details/summary, .more, footer, reduced-motion block. `scroll-behavior:smooth` only on `.wkp`, with the reduced-motion override. Sticky bar `top: var(--app-header-h, 60px)` (NOT 0); `.day{scroll-margin-top}` must clear header + bar (use calc with the same variable, bar is 48px + 3px border). No `@import`, no external fonts (the mockup font stacks are system fonts: keep as is).
2. `BachataWeekendPoster.tsx`: component taking `{ days: WeekendDay[]; all: CalendarEventRow[] }` (types exported from BachataWeekend.tsx; if a circular import is a problem, move nothing: pass data via props only and import types with `import type`). Renders inside `<div className="wkp">` plus `<style dangerouslySetInnerHTML={{__html: WEEKEND_POSTER_CSS}} />` (static string, safe):
   - hero: kicker (`Fri 11 - Sun 13 Dec` style range from the day keys, plus ` - N events`; if 0 events show only the date range), the real `<h1>` with three spans so the h1 text reads exactly "Bachata this weekend in London" (spans separated by plain spaces), intro line from the mockup.
   - sticky day bar `<nav aria-label="Jump to a day">`: one plain `<a href="#fri|#sat|#sun">` per day shown (1 to 3 days, flex:1), label `Fri <small>11 - N</small>`. Default highlight (first day) is CSS-only (`:first-child`), no JS, no scroll-spy needed. Works with no JS.
   - per day `<section id=...>` with `<h2>` whose text is exactly `dayHeading(key)` (e.g. "Friday 11 Dec"; the big decorative numeral is an aria-hidden span), then `<p className="cnt">N event(s)</p>`, then rows, or the existing empty sentence style from the mockup (`.none`) when the day has no events.
   - whole-weekend empty state = `.allnone` block with the same links as today's page.
   - event row = `<Link to={eventHref(e)}>` (same href function as today) with the mockup's markup: tilted pin + tile (alternate `.flip` on every second row). ONLY the first 3 events of the whole weekend (in day order, index 0-2 across `all`) with a non-empty `cover_image_url` render an `<img>` (width 114 height 142, `loading="lazy"`, alt = event name, `object-fit:cover`); every other row shows the orange time block (tile with the time text, aria-hidden since the time is also in the text). For a flyer row the real time shows in `.time` beside the title; for a no-flyer row the time is in the tile and `.time` stays hidden (mockup behaviour). Time text = `fmtTime(e.occurrence_starts_at)`, venue = `e.location`, link text "See details".
   - image failure must fall back to the time block EVEN WHEN THE IMAGE FAILED BEFORE HYDRATION: a server-rendered <img> never fires React onError if it errored before hydrate. Use a small client hook/ref: on mount, for each flyer `img` check `img.complete && img.naturalWidth === 0` and flip that row to the no-flyer state; plus a normal `onError`. State is per row; markup before hydration must equal the server markup (no hydration warning).
   - FAQ: `<section id="faq">` heading "Quick answers before you go" (mockup markup), `WEEKEND_FAQS` rendered as `<details><summary>` (first one open), and ONE `<script type="application/ld+json">` from `buildWeekendFaqJsonLd()` via `serialiseJsonLd` (same helper the page already uses). Do not emit any other FAQPage on the page.
   - "Not this weekend?" link list: same 8 links as the mockup, hrefs = the existing `OTHER_NIGHTS` entries plus /classes and /learn-bachata-london.
   - footer text exactly as mockup ("Bachata Calendar - London"). No other claims anywhere.
   - Keep the existing `ItemListJsonLd` (rendered by the parent, once).
3. `BachataWeekend.tsx`: `import { flags } from '@/lib/featureFlags'`. When `flags.weekendPoster` is true return `<GlobalLayout showSubheader={false}>` + ItemListJsonLd + `<BachataWeekendPoster days={days} all={all} />`; otherwise return EXACTLY the current JSX (do not reformat, rename or reorder it: the off path must diff as zero changes in that block). Keep the hooks above the branch so hook order is identical in both states.
4. `tests/ssr/weekendPosterSsr.test.tsx` (copy the setup style of tests/ssr/eventLevelBadgeSsr.test.tsx or festivalDaysAwaySsr.test.tsx; read one first; mock the flag with the pattern in tests/client/festivalGridCard.test.tsx lines 10-14). Render to static markup with `renderToString`, for BOTH flag states:
   - flag OFF: output equals today's markup (snapshot-free check: contains `Other nights`, does not contain `class="wkp"`, h1 text unchanged).
   - flag ON, real-shape fixture of 7 events over Fri/Sat/Sun (first 3 with cover_image_url, rest null; one long name of 60+ chars; one event with null location): exactly one h1 whose text is "Bachata this weekend in London"; three h2 day headings "Friday 11 Dec", "Saturday 12 Dec", "Sunday 13 Dec"; exactly 3 `<img`; 7 event links; FAQ text of all 4 `WEEKEND_FAQS` present in HTML AND exactly one `FAQPage` JSON-LD; ItemList JSON-LD present once; sticky bar has 3 `href="#...` anchors; contains no "undefined", "null" or "NaN" text.
   - flag ON, Saturday as today (2 day blocks) and Sunday as today (1 block): bar shows 2 / 1 anchors. Whole weekend empty: `.allnone` text present, no day bar anchors crash, h1 still present.
   - image-fallback unit: a row whose `cover_image_url` is empty renders no `<img>` and shows the time block.
   Also run a hydration check if the repo has a pattern for it (grep tests for `hydrateRoot`); if none, say so under NOT verified.

## Rules for this job
- Read this brief with `git fetch origin brief/weekend-poster-pr2-poster` then `git show FETCH_HEAD:docs/briefs/weekend-poster-pr2-poster.md`. Never call `gh api`.
- Files over 2 KB that already exist go through scripts/safe-edit.py; new files through scripts/safe-write.py (the repo hook prints the exact call). Use HTML entities (`&mdash;`, `&rarr;`, `&middot;`) in JSX text, never raw unicode punctuation.
- Do NOT run vitest, tsc or the build on this PC: tests via `node "$HOME/.claude/bin/dell-run.mjs" website <sha> -- <cmd>` after pushing (workers in the cloud run them directly). Push early.
- Do not add dependencies. No new network calls: use the same hook and data as today.
- Walk: if you can, run the preview at 390x844 with the flag on and compare with the mockup (sticky bar under the site header, tilt and tape visible, no horizontal scroll). If you cannot, say so under Phone QA "Not verified". The orchestrator walks it on the Dell before merge.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, src/lib/featureFlags.ts, src/pages/seo/weekendFaq.ts, GlobalLayout.tsx, app/routes/*, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: the 7-row prod weekend shape above plus empty-day, 1-day, 2-day, whole-empty cases / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: 390x844 / - Walked: / - Not verified:); flag OFF renders exactly today's page (test proves it); tests green; every CI job step that applies has been run and the per-job table is in the PR body; the PR body says the flag is OFF and how to turn it on (VITE_ENABLE_WEEKEND_POSTER=true); last commit subject ends with the [worker-done ...] marker.
