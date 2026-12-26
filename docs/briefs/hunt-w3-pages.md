Branch: claude/hunt-w3-pages
Size: 7 files, 300 lines
Brief-version: 2
Design: none (bug fixes; screens keep their current look)

# WEBSITE: city of /parties and /classes calendar, privacy page host (B9, B101)

Fix every bug below at its cause. Each bug needs a test that fails before the fix and passes after it. One commit per bug.
Re-read each bug against current main first; line numbers below may have moved. Reuse before new code. Typed input is never lost.
When done: write a docs/handover file with the ready PR body; the last commit message ends with [worker-done <ticket>].

Owner 2026-12-26: calendar files may change for the city behaviour of B9 only, NO look change. /parties and /classes stay.
B101 (owner 2026-12-26): the privacy page names Cloudflare as host and discloses the analytics script the site loads. Check the real script before writing the words.
No database change. HTML entities in JSX. You may add test files.

## What main lacks
- changed: B9 is fixed -- grep: hunt_w3_pages_b9_fixed
- changed: B101 is fixed -- grep: hunt_w3_pages_b101_fixed

## Files
- `src/components/EventCalendar.tsx`
- `src/pages/Parties.tsx`
- `src/pages/Classes.tsx`
- `src/pages/Privacy.tsx`

## Bugs
### B9 Bare /parties and /classes say London but the calendar loads the visitor's stored city
- Where: `src/components/EventCalendar.tsx:96` (calendar-dates) - CONFIRMED
- What the person sees: Someone who once opened the Birmingham page sees 'Every regular bachata social... in London' above a calendar holding only Birmingham's few dates. London looks almost empty.
- How it happens: 1. Open /city/birmingham-gb once, which stores that city. 2. Later open /parties from Google or a link. The title, intro and 'this week' list are London, but the calendar requests birmingham-gb. Its subscribe links also use birmingham-gb, so the person can subscribe to the wrong city's feed.
- Proof: src/components/EventCalendar.tsx:96 is `useCity().citySlug ?? HOME_ROOT_CITY_SLUG`, used for both the data (:144) and the ICS feedUrl, and the component accepts no city prop. Parties.tsx:21-23 and Classes.tsx:29 resolve the page city from the URL slug (bare route stays London) but render <EventCalendar defaultCategory=...> with no city (Parties.tsx:62, Classes.tsx:67/87). CityContext takes the slug from the path, else localStorage. So a visitor with a stored non-London city who opens bare /parties gets London page chrome over that other city's calendar. Row counts claimed by the finder were not re-checked. P687 (fixed) is related but is the no-stored-city case.
- Long-term fix: Root cause: two sources of 'which city is this page' (URL via resolvePageCity, and stored context inside the component). Give EventCalendar a required citySlug prop fed by the page's resolvePageCity result, used for data, ICS feed link and headings. Callers: Parties.tsx, Classes.tsx and any other <EventCalendar> render; Tonight.tsx:130-180 has the same split (name from resolvePageCity, query from raw context). EventCalendar is density-excluded, so ask Ricky first. Guard: test that renders /parties and /classes with a stored city different from the page city and asserts the RPC city equals the heading city.

### B101 Privacy page names the wrong host and denies the analytics script it loads
- Where: `https://www.bachatacalendar.co.uk/privacy:80` (live-walk) - CONFIRMED
- What the person sees: A legal statement visitors rely on is inaccurate.
- How it happens: /privacy says the site is hosted on Vercel and that no third-party analytics scripts are loaded; the live response is served by Cloudflare and the page loads Cloudflare's web analytics beacon, which posts to cdn-cgi/rum on each page.
- Proof: Privacy.tsx:80 says no third-party analytics scripts are loaded and :87 says the site is hosted on Vercel. A curl of the live page with an Android UA and Accept text/html returned a static.cloudflareinsights.com beacon.min.js tag, and app/csp.ts:17-21 deliberately allows it. Responses are served by Cloudflare, with Vercel at most behind the Worker.
- Long-term fix: Owner decides: turn off Cloudflare Web Analytics or disclose it, and name Cloudflare (plus Vercel only if it still serves as origin) as host. Then update Privacy.tsx and any other legal or cookie copy. Guard: a prod-smoke check that lists third-party script hosts in the live HTML and fails on one that the privacy page does not name, so CSP allow-list changes force a copy update.
