# Brief: remove the "All" chip from the people directory (PR 1 of 2)

Owner click 2026-12-03 (/critique pick "Pro: two PRs"): the All Profiles page (`/all-profiles`) is redundant because every person gets a dancer profile. Remove it in two PRs. This brief is PR 1 only.

Size: 2 files, 20 lines

## PR 1: remove the chip (max 2 files, about 10 lines)
1. `src/modules/people-directory/PeopleChips.tsx:26`: delete the row `{ id: 'all', label: 'All', href: '/all-profiles', show: true }`. Check nothing else in the file depends on the 'all' id (selected-state logic, types, counts).
2. `src/modules/people-directory/__tests__/peopleChips.test.tsx`: update to match.
   - Drop the `['/all-profiles', 'all']` case (line 18).
   - Drop the `['all', 'All', '/all-profiles']` row (line 42).
   - The chip total drops from 8 to 7: change `toHaveLength(6)` to 5 (line 57), the "renders 8 links" title and the expected hrefs list (lines 76 and 84) to 7, with no `/all-profiles`.
   - Add one case: on `/all-profiles` no chip is selected.

## Not in PR 1
- Do NOT touch `AnimatedRoutes.tsx`, `app/routes.ts`, `app/routes/list.all-profiles.tsx`, the page, the hook, SEO or breadcrumb entries. The page keeps working by URL (it is `noindex`).
- No switch. A plain revert is the rollback.
- Do NOT remove `all-profiles` from the reserved slug lists (admin migration `20261125172333_event_address_nodash_v1.sql:160`, `tests/fixtures/rpc-bodies/_event_address_reserved_v1.sql:26`, `tests/fixtures/website-top-level-routes.json:7`, `app/lib/eventRootForward.ts:23`). The slug must stay reserved forever.

## Checks
`npm run test:unit` for the people-directory tests, `npm run lint`, then `npm run pre-ship`. PR body from the template, with an honest "Not verified" line. Never run `gh api` (permission prompt hangs a worker): read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.

## PR 2 (a separate brief, after PR 1 is merged)
Client `<Navigate replace>` to `/dancers`, plus the server route in `app/routes.ts:62` (redirect, not render). Then delete `src/pages/AllProfiles.tsx`, `src/hooks/useAllProfiles.ts`, `app/routes/list.all-profiles.tsx`, the `allProfiles` entries in `siteIa.ts:54` and `buildSeoForRoute.ts:125`, and the specs and docs row (`docs/arcs/site-structure.md:56`) that pin it. Check the `get_all_profiles_v1` contract script and keep the reserved slug.
