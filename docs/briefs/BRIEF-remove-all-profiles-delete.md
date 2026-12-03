# Brief: delete the dead All Profiles page (PR 2b of 3)

Owner pick 2026-12-03. PR 1 (chip, #2798) and PR 2a (redirect, #2800) are merged; `/all-profiles` now 302s to `/dancers` on prod. This PR deletes the code nothing reaches any more. Deletions and small edits only; no behaviour change.

Size: 9 files, 330 lines (3 deleted, 6 edited; pure removal, owner-approved split already used once)

## Delete
1. `src/pages/AllProfiles.tsx`
2. `src/hooks/useAllProfiles.ts` (first grep: only AllProfiles.tsx and the matrix test import it)
3. `docs/handovers/handover-all-profiles-redirect.md`

## Edit
4. `src/lib/breadcrumbs/siteIa.ts:54`: delete the `allProfiles` entry.
5. `src/lib/seo/buildSeoForRoute.ts:127-132`: delete the `allProfiles` block. If a route-id union or type lists it, remove it there too.
6. `tests/seoBuilder.test.ts:7`: delete the `allProfiles` noindex assertion (and the `it` if it is then empty).
7. `src/components/people/__tests__/nationalityFlag.surfaces.matrix.test.tsx`: remove the `AllProfiles` import (line 67) and the `/all-profiles (AllProfiles.tsx)` surface (about line 183); fix any count the test pins.
8. `src/lib/__tests__/pageReachability.test.ts:83`: delete the `src/pages/AllProfiles.tsx` KNOWN_UNREACHABLE row (the list-holds-no-deleted-page test fails otherwise).
9. `docs/arcs/site-structure.md:56`: remove `/all-profiles` from the route list and add "(`/all-profiles` redirects to `/dancers`, 302)". Lines 11 and 21 are history: leave them.

## Keep (do NOT touch)
- `app/routes/list.all-profiles.tsx` and its `app/routes.ts:62` registration (the live redirect).
- The `/all-profiles` Navigate route in `AnimatedRoutes.tsx` and the entry in `catchallClientPaths.ts`.
- The reserved slug lists (`app/lib/eventRootForward.ts:23` etc.).
- `get_all_profiles_v1` RPC and its mentions in `src/types/*`, `nationality.ts`, `scripts/check-people-public-read-contract.mjs` (the contract script still checks it; read it and leave it green). Do not run any prod write.

## Checks
Before deleting, grep `src app tests scripts` for each symbol (`AllProfiles`, `useAllProfiles`, `allProfiles`) and confirm only the files above use them. Then `npm run test:unit` for the touched tests, `npx tsc --noEmit -p .` (0 errors in touched files), `npm run lint`, `npm run pre-ship`. Tests/deletes only: delete the Phone QA section of the PR body. PR body from the template with an honest "Not verified" line. Never run `gh api`; read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.
