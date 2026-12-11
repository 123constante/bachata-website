# Brief: Home fixture page, so each mockup case can be shot with the mockup's own data
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. This is a continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 4 files, about 300 lines

## Goal
A pixel diff of the flag-on Home against the mockup frames fails only because the real test account has different data. Add a flag-gated test page that renders the real flag-on Home (R4HomeMatch, inside the real R4Shell) with the exact data of each mockup case, so the case can be screenshotted at 390x844 and diffed. Flag OFF = the route does not exist and nothing changes anywhere.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option and no product behaviour: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Specs with every text, size and colour: docs/design/match/home/<case>.md (cases tonight, after, salesoff, draftnight, draftphoto, sthalf, stcheck, stmore, stpay). The data each case shows (names "Bachata Fridays" / "Winter social", dates Fri 11 Dec / Fri 18 Dec / Sat 19 Dec, "12 sold" "3 sold" "7 sold", "9 of 12 are in", waiting invites Marco and James with the Beginners/Improvers class text, "3 answers left" profile tile, tabs with the You tab) is in those spec files. R4HomeMatch.tsx reads its data through hooks (useP3Home, useStripe, useProfileProgress, door-night useQueries, useP3RefLink) plus props c/last/clock/waiting. Seed these through a pre-filled React Query client (same query keys, staleTime Infinity, retry false) and props: do NOT mock modules, do NOT touch the network, do NOT change R4HomeMatch or any hook.

## What main lacks
- a flag organiserMatchFixtures (VITE_ENABLE_ORGANISER_MATCH_FIXTURES, default false) -- grep: organiserMatchFixtures
- the fixture route /account/p3/fixture/home?case=<case> -- grep: homeFixture

## Files
- src/lib/featureFlags.ts
- src/modules/organiser/p3/r4/__fixtures__/homeFixture.tsx (new)
- the file that registers the /account/p3 routes (find it with grep; one route line, only when the flag is on)
- src/modules/organiser/p3/r4/__tests__/homeFixture.flag.test.tsx (new: flag off = route absent; flag on = ?case=tonight shows "Scan tickets at the door" and "9 of 12 are in.")

## What to build
1. Read INVENTORY.md rules, the nine specs, R4HomeMatch.tsx, R4Home.tsx, R4Shell.tsx and where the P3 routes are registered.
2. Build the fixture page: for ?case=<case> render the same tree the real Home route renders (R4Shell with the Home tab, the flag-on Home body), with the query cache and props seeded from the spec data. Bottom tab bar as the spec shows it (4th tab "You": if that needs the existing flag organiserLookYou, read the flag through the same flags object, do not change it). Signed-in/auth/org context: use the same providers the real route uses; seed what they read.
3. All nine cases must render the spec text. Run tsc and the r4 vitest folder.
4. Fill the "TO FILL" lines of the PR #3035 body "## Verified on real data" and "## Phone QA" sections only if still unfilled; end with the coverage count line.

## Do NOT touch
INVENTORY.md, R4HomeMatch.tsx, r4HomeMatch.css, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
