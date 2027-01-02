"Tidy the public organiser page (/organisers/:id) and redraw contacts and Next events."
Drawing: https://claude.ai/artifact/VQctYWofwMezMEGeazZTp1 (build-v2.cjs in plans/organiser-page-mockups). Code read at origin/main 0d5d668ec. Look-only rebuild: no new saves, no money.

## Journeys
1. Visitor arrives: search, /organisers list, home page, event page chip, festival page, tickets block, person page card, Google/sitemap, old id or slug (redirects), subdomain (behind a switch).
2. Visitor leaves: Back to /organisers; event card or dates-list row to /event/:id?occurrenceId=; team to /dancers/:slug; WhatsApp, call, Instagram, website open outside; Browse events; Claim; report a problem.
3. Visitor shares: browser URL only (no share button).
4. Organiser or manager arrives: sign-up "See my page", onboarding, door page, dashboard share link, Details deep link (#hash), claim return ?claim=1.
5. Organiser edits: pencils (photo, name, meta, about, links, contact, team), Create event, Complete your page; draft values show in place.
6. Admin arrives: front door links, invite page URLs.
7. Page gone: 404 with noindex. Feed failed: retry, stays indexable.

## Data sources (filters as defined)
- organiser_profiles: visitor sees live only; city name can time out (line then shows type only).
- get_organiser_public_events_v1: live, ended, paused-with-past series; a night with no match is dropped; if it fails, both lists fail.
- get_organiser_nights_v2 upcoming: cancelled out, ended >6h out, page asks 20 (max 100). One row per DAY: multi-day events repeat.
- get_organiser_nights_v2 past: 730 days, 200 rows max, whatever the page asks. Counts and year chips cover 2 years at most.
- get_organiser_public_contact_v1: phone only with show_phone_publicly; two blanks = hidden or empty. Call uses the same switch.
- Instagram, website: profile row, no consent switch. Facebook not shown. Email not shown (P758).
- organiser_public_team_v1: owners, managers and listed people with visible named profile; no role labels.
- organiser_ownership_v1 / claim_hint / full_profile: claim line, "managed" badge, owner tools.
- Prod (54 live): 24 nothing coming up, 6 no past, 16 over 20 upcoming rows, 7 multi-day, 30 unclaimed, 22 no website, 45 no founded year, 4 no team, 1 no logo.

## Grid
Column "cancelled": n/a for all rows, cancelled dates are never returned. Loading and slow phone: the live page's skeleton, kept (standard design).
| screen | empty | one | many | past | loading/slow | error | no access |
|---|---|---|---|---|---|---|---|
| top + stats | mocked (No events yet) | mocked | mocked | mocked (Nothing coming up) | n/a: skeleton | mocked | n/a: 404 as today |
| contact | n/a: section hidden when nothing public | mocked (No phone) | mocked (4 rows, long address) | n/a: no dates | n/a: skeleton | mocked | mocked (Owner's view) |
| team | n/a: hidden when none | mocked | n/a: largest is 2, row wraps | n/a: no dates | n/a: skeleton | mocked | n/a: public |
| next events | mocked (hidden) | n/a: same card | mocked (Over 20 dates) | n/a: past section | n/a: skeleton | mocked | n/a: public |
| dates list | n/a: opens only for series | n/a: series is 3+ | mocked (8 dates) | n/a: upcoming only | n/a: already loaded | n/a: no fetch | n/a: public |
| past events | mocked (No events yet) | n/a: same card | mocked (See all) | mocked | n/a: skeleton | mocked | n/a: public |
| claim line | mocked (claimed: hidden) | mocked | n/a: one line | n/a | n/a: appears when known | n/a: hidden if unknown | mocked (Owner's view) |

## Silent decisions (my defaults)
D1 A multi-day event is one card with a date range, counted once. Live page repeats it.
D2 Next events asks for 100 dates, not 20; a cut-off list says "Next 100 dates", never a total (owner picked Pro 2027-01-02).
D3 Dropped from today's page: "Full profile" mark, month dividers, countdown chips, Copy buttons, email row. Category stays in the town line.
D4 "Events hosted" = past non-cancelled dates, last 2 years, shown from 1 up. "Since" = founded year, else estimate as today, else tile hidden.
D5 Claim line keeps every existing state (sign in, claim by email, request, request sent, claimed, ?claim=1 return).
D6 Owner tools, SEO, 404, view counting, list impressions, report link: unchanged.
D7 No website or no Instagram: that row is left out. No logo: initials as today.

## Done when
1. The live page matches the drawing at 390, and 1280 shows nothing a person would notice.
2. Nothing spills sideways at 320.
3. A 3-day festival shows once with its range.
4. A series with more than 20 dates shows its true count; a list cut off at 100 says "next", not a total.
5. With nothing coming up, there is no Next events section and no Next night tile.
6. A hidden phone shows no WhatsApp or Call row, and no number anywhere in the page.
7. A failed feed shows a retry line in its own section, and the rest still works.
8. A signed-in owner can still reach every edit control; typed input is never lost on any error.
9. Every claim state reaches the same place as today.

## Not drawn yet
Claim states other than the plain line (D5, kept as built today).

## Critique (2027-01-02, opus; verdict keep after two fixes)
- Upcoming rows are one per day and are not de-duplicated (origin/main OrganiserProfile.tsx, upcoming loop): merge by occurrence_id before grouping and stats, or a festival shows as "3 dates".
- One organiser has 215 upcoming dates: 100 is not the whole list, so say "next N dates" when capped; update tests that pin 20 (organiser.loader, organiserPastWindow, nightsCityWording).
- D6 exception (PLAN.md:12 owner choice): with nothing coming up the whole section goes, including the owner's Create button and "Browse events".
