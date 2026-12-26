Branch: claude/hunt-w3-lists
Size: 7 files, 400 lines
Brief-version: 2
Design: none (bug fixes; screens keep their current look)

# WEBSITE: hunt wave 3 directory and search buttons, filters and empty states (B19, B20, B22, B96, B105)

Fix every bug below at its cause. Each bug needs a test that fails before the fix and passes after it. One commit per bug.

Rules: reuse before new code. No layout or look change beyond what a bug names; if a fix needs a new screen, step or visible element that is not described, do not build it and say so in the PR body. No database change: where a fix says "admin repo", do the website half only and name the rest in the PR body. Typed input is never lost. HTML entities in JSX. Calendar files are off limits. You may add test files. If the file cap is not enough, fix the bug inside the listed files and name the rest in the PR body.

Inventory first: before editing, list every screen and save you will touch (INVENTORY.md section in the PR body) with a coverage count.

## What main lacks
- changed: B19 is fixed -- grep: hunt_w3_b19_fixed
- changed: B20 is fixed -- grep: hunt_w3_b20_fixed
- changed: B22 is fixed -- grep: hunt_w3_b22_fixed
- changed: B96 is fixed -- grep: hunt_w3_b96_fixed
- changed: B105 is fixed -- grep: hunt_w3_b105_fixed

## Files
- `src/pages/Videographers.tsx`
- `src/pages/Venues.tsx`
- `src/pages/SearchResults.tsx`
- `src/pages/VendorDetail.tsx`
- `src/pages/Vendors.tsx`

- tests beside the files above (new)

## Bugs
### B19 Videographers page: "View Portfolio" does nothing and the category tabs do not filter
- Where: `src/pages/Videographers.tsx:163` (directories-search) - CONFIRMED
- What the person sees: Someone sent here to book a photoshoot meets a dead main button and tabs that light up without changing the list.
- How it happens: From a person page tap "Book a photoshoot", or tap the Video chip, to reach /videographers. Tap "View Portfolio": nothing happens. Tap a category: only the highlight moves. The table holds 2 videographers in production; I did not check how many are active.
- Proof: src/pages/Videographers.tsx: the 'View Portfolio' Button has no onClick or link, and activeCategory only changes the highlight, never the list. The route is reachable (AnimatedRoutes, app/routes.ts, PeopleChips Video). Read-only prod count: 2 videographers, 0 active, so today visitors see the empty state and tabs that do nothing; the dead button appears as soon as one is activated.
- Long-term fix: Make the button an external link to the row's website or instagram (both columns exist) through the shared safe-external-link helper, and hide it when neither is valid. Either filter the list by activeCategory using a real column or remove the tabs. Guard: render test asserting every button or tab on the page changes something or is a link.

### B20 Venues outside London are labelled as London
- Where: `src/pages/Venues.tsx:57` (directories-search) - CONFIRMED
- What the person sees: A venue abroad, or one with no address, can be shown as being in London.
- How it happens: A published venue with no recognised London area is grouped under "Other London", and one with no address shows "London". Production has published venues in Tunisia, Turkey and Hungary (1 each) and 2 with no country. I did not confirm whether londonVenueRows removes these from the London page, so the reach may be limited to rows with missing data.
- Proof: Narrower than claimed, and partly different. On the London page rowsForCity -> londonVenueRows drops rows with a non-London city_name, so Tunisia, Turkey and Hungary venues are not shown there. The `v.address ?? 'London'` fallback hits no row today: prod v4 list has 0 venues with neither station nor address. The real defect is on other cities' pages (/city/:slug/venues routes to Venues): deriveArea only knows London postcode letters, so B43, B40, NG1 and foreign codes get area null, are grouped 'Elsewhere' and headed 'Other London' (Venues.tsx:57, 539). The London area chips also show there. Confirmed from code plus prod postcodes; page is client-rendered so not curl-checked.
- Long-term fix: Root cause: Venues.tsx was built London-only and later given a city cut. Make area grouping and area chips depend on city.isLondon; other cities get one ungrouped list headed with city.name. Replace the literal 'London' address fallback with city.name. Keep the London words behind one helper that takes PageCity. Guard: render test of the venues page for Birmingham and a foreign city asserting the text 'London' does not appear.

### B22 "Clear all" in search filters leaves the Level filter on
- Where: `src/pages/SearchResults.tsx:223` (directories-search) - CONFIRMED
- What the person sees: After clearing filters, results are still narrowed by level, and the filter count does not show that one is active.
- How it happens: Open a search URL with a level set, then open Filters and tap "Clear all". The level parameter stays in the URL and the filter badge shows none active.
- Proof: Read in code. pages/SearchResults.tsx clearAllFilters deletes time, eformat, ecat, styles, from, to and city but not 'level'; level is parsed at :192 and passed to useSearchResults, and activeGroups leaves it out. Mitigation: LevelFilterChips are visible in the results header for the all and events facets, with their own toggle (about :283-288), so the person can see and undo it there.
- Long-term fix: Root cause: the filter parameter names are listed by hand in several places. Define one FILTER_PARAMS list next to the parsers (parseLevelParam and the others) and derive clearAll, the active count and activeGroups from it; 'level' joins it. Guard: a test that sets every parameter in FILTER_PARAMS, taps Clear all and expects only the query and facet to remain.

### B96 Vendor category chips and 'Browse products' links do nothing useful
- Where: `src/pages/VendorDetail.tsx:292` (organiser-team-classes) - CONFIRMED
- What the person sees: Tapping a category on a vendor page opens the full unfiltered vendor list. Tapping 'Browse products' opens Overview, not Products.
- How it happens: On /vendors/:id tap the category chip 'Shoes': /vendors?category=Shoes opens with no filter set. On /vendors tap 'Browse products': the Overview tab shows. Prod has only 2 vendors now, so the reach is small.
- Proof: VendorDetail.tsx:292 and :476 link to /vendors?category=..., Vendors.tsx:287 navigates with ?tab=products, but neither file uses useSearchParams: Vendors.tsx:24-28 starts category as '' and VendorDetail.tsx:56 starts the tab as 'overview'. Vendors is routed.
- Long-term fix: Keep category, search, city, page (Vendors) and tab (VendorDetail) in useSearchParams, validated against the allowed values, which also fixes Back and reload. Guard: a contract test listing internal links with query keys and asserting the target page reads each key.

### B105 Vendors page blames filters when none are set
- Where: `https://www.bachatacalendar.co.uk/vendors:183` (live-walk) - CONFIRMED
- What the person sees: An empty section reads as a mistake by the visitor and offers nothing to do, with dead Previous/Next buttons.
- How it happens: Open /vendors with no filters: 'No vendors found for the current filters.' and 'Page 1 of 1'.
- Proof: src/pages/Vendors.tsx:181-185 shows 'No vendors found for the current filters.' for any empty result without checking whether a filter is set, and the pagination ('Page X of Y' with disabled buttons, ~296-310) always renders. A Reset control exists at :90. /vendors returns 200. Prod has 2 vendor rows; whether they are publicly visible was not checked.
- Long-term fix: In Vendors.tsx split the two empty states: with filters active, keep the copy plus a Reset button in the empty state; with none, say there are no vendors yet and offer what the person can do. Render pagination only when pageCount > 1. Look for the same single-copy empty state on other directory pages and use one shared empty-state component. Guard: table test for unfiltered empty, filtered empty and one page.

## Six situations
- Signed out: each fixed screen behaves as before unless the bug is about signing in.
- No signal: a failed read or send says so with a retry, never shown as empty, saved or the person&rsquo;s mistake.
- Reload or Back: no saved or typed state is lost; pending sign-in work runs once.
- Second save: a second tap while sending is ignored and is not reported as a failure.
- Account type: unchanged unless the bug names one.
- Off or not loaded: a part that fails to load shows the failed state with a retry.

## Done when
- A new test per bug fails before the fix and passes after it.
- `npm run test:unit`, `npm run lint` and typecheck (tests included) pass.
- The PR body says for each bug: fixed, or what is left and why.
- Push once. Never merge, approve or deploy. Never run `gh api`.
