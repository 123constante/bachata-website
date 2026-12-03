# Brief: redirect /all-profiles to /dancers (PR 2a of 3)

Owner pick 2026-12-03: remove the All Profiles page and redirect it to `/dancers`. PR 1 (chip) is merged (#2798). This is PR 2a: the redirect only. PR 2b (a separate brief, after this merges) deletes the dead page, hook and entries.

Size: 5 files, about 60 lines

Risky class (routing). Switch: none; a plain revert is the rollback. The redirect is a 302 until the owner confirms, never a 301 (browsers cache a 301 for good).

## Changes
1. `src/components/AnimatedRoutes.tsx:187`: replace the `/all-profiles` route element with `<Navigate to="/dancers" replace />`. Remove the now-unused lazy import at line 37 only if nothing else uses it (PR 2b deletes the page; leave the import if removing it fails typecheck).
2. `app/routes/list.all-profiles.tsx`: keep the file and its `app/routes.ts:62` registration. Replace the default component with a `loader` that does `throw redirect("/dancers", 302)` (look at `app/routes/event.tsx:112` for the pattern). Keep the query string out. Remove the `meta` export and the `AllProfiles` page import.
3. `tests/siteStructureS4b3.test.ts`: remove the `all-profiles` meta row (lines 4, 12). Keep the check that `routes.ts` registers the route (line 27). Add one test: the route module exports a loader that redirects to `/dancers`.
4. `tests/seoBuilder.test.ts:7`: leave as is (the `allProfiles` SEO entry stays until PR 2b).
5. `tests/e2e-phone/helpers.ts:224` and `tests/e2e-phone/people-nationality-flag.phone.spec.ts:65`: drop `/all-profiles` from the list and from the cases (it no longer renders cards).

## Not in this PR
- Do NOT delete `src/pages/AllProfiles.tsx`, `src/hooks/useAllProfiles.ts`, or the `siteIa.ts` / `buildSeoForRoute.ts` entries (PR 2b).
- Do NOT touch `catchallClientPaths.ts`, the reserved slug lists, or `get_all_profiles_v1`.
- `src/components/people/__tests__/nationalityFlag.surfaces.matrix.test.tsx` imports the page: leave it for PR 2b.

## Checks
`npm run test:unit` for the touched tests, `npm run lint`, `npm run pre-ship`. PR body from the template with an honest "Not verified" line (no preview walk of the redirect). Never run `gh api`; read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:<path>`.
