# Brief: My events fixture page, so each mockup case can be shot with the mockup's own data
Brief-version: 2
Branch: claude/match-my-events
Lane: normal, Sonnet. Repo 123constante/bachata-website. This is a continuation of PR #3036 (branch claude/match-my-events): push to the same branch, do not open another PR.
Size: 3 files, about 220 lines

## Goal
A pixel diff of the flag-on My events screen against the mockup frames fails only because the real test account has different data. Add a flag-gated test page that renders the real flag-on My events (R4EventsMatch, inside the real R4Shell) with the exact data of each mockup case, so each case can be screenshotted at 390x844 and diffed. Flag OFF = the route does not exist and nothing changes anywhere.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option and no product behaviour: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Specs with every text, size and colour: docs/design/match/my-events/<case>.md (cases usual, rooms, gap, one, draftevent, home-empty). Pages "Fridays" and "Sundays", series "Bachata Fridays" (live; draftevent: draft), single series "Winter social" (case one), dates Fri Nov, Fri Dec, Fri Jan, Fri Feb, "Next party" Sat Dec 19 "Christmas Social", are in those spec files. Pattern to copy exactly: src/modules/organiser/p3/r4/__fixtures__/homeFixture.tsx (seeded QueryClient via organiserHomeQueryKey, own MemoryRouter with the UNSAFE_LocationContext/RouteContext clear, R4Shell with an index body). Here the router path is P3_PATHS.events and the body is <R4EventsMatch c={useEventChoice()} redirect={...} confirmation={undefined} /> (read R4Events.tsx for the exact redirect value to pass, use the same useNoPageRedirect). Seed data through the pre-filled React Query client (staleTime Infinity, retry false) and props: do NOT mock modules, do NOT touch the network, do NOT change R4EventsMatch or any hook. Today in the fixture is 2026-12-11. Case home-empty = organiser with no series.

## What main lacks
- the fixture route /account/p3/fixture/events?case=<case> -- grep: eventsFixture
- extends: the flag organiserMatchFixtures and the home fixture route -- grep: organiserMatchFixtures

## Files
- src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx (new)
- src/modules/organiser/p3/shell/P3Routes.tsx (one lazy import and one route line next to the home fixture line, only when flags.organiserMatchFixtures)
- src/modules/organiser/p3/r4/__tests__/eventsFixture.flag.test.tsx (new: flag off = route absent; flag on = ?case=usual shows "My events" and "Bachata Fridays")

## What to build
0. Write INVENTORY.md first: no. Do NOT write it; read its rules only.
1. Read INVENTORY.md rules, the six specs, R4EventsMatch.tsx, R4Events.tsx, homeFixture.tsx and P3Routes.tsx.
2. Build the fixture page for ?case=<case>: same tree the real Events route renders, data seeded from the spec. Needs flags organiserLookEvents, organiserMatchMyEvents, organiserMatchFixtures on (say so in a file comment).
3. All six cases must render the spec text. Run tsc and the r4 vitest folder.

## Do NOT touch
INVENTORY.md, R4EventsMatch.tsx, r4EventsMatch.css, R4Shell.tsx, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-my-events; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
