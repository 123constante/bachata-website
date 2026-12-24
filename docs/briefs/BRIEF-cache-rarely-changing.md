# BRIEF: keep rarely-changing reads longer, safely

Branch: claude/cache-rarely-changing
Brief-version: 2
Size: 14 files, 500 lines

## What main lacks
- changes: clearing personal data when the signed-in person changes -- grep: isPublicQueryKey
Repo: 123constante/bachata-website. One PR. Base: origin/main (research read d87b1faa3; line numbers may have moved).
Owner approved 2026-12-24 ("Build this: Pro", 5 minute window). No screen may look or read differently. No feature flag: undo is reverting the PR.
Read this brief with `git fetch origin brief/cache-rarely-changing && git show FETCH_HEAD:docs/briefs/BRIEF-cache-rarely-changing.md`. Never run `gh api`.

## Part A (do first): clear personal data when the signed-in person changes
- Today `src/hooks/useAuth.tsx` (auth state listener, about :126-134) changes the user without touching the query cache. Only signOut and account delete clear it, so expiry, sign-out in another tab and an email swap leave the first person's data.
- Fire ONLY when a known user id becomes nobody or a different id. Never on first resolution, token refresh or the same id again. Do not change the order of the signOut steps or sign-in itself.
- Do NOT `queryClient.clear()` on this path: it drops public data too, so an open event page goes back to loading while someone is typing. Keep a named list of PUBLIC query-key roots and remove every other query. Anything not on the list counts as personal.
- Add the user id to these keys (and to every invalidate/set/remove of them): my-roles, my-role-intent, my-role-details, my-lineup-appearances, my-profile-progress, profile-match-candidates, my-teach-requests, series-workspace, date-detail. Search for any other personal key without the id and fix it too.
- Clear leftover person-scoped browser storage (email, name, city, "skip finish profile": `src/lib/personScopedStorage.ts`) but NEVER the sign-in token keys (`sb-...-auth-token` and its -user / -code-verifier), which may already belong to the new person. So do not reuse `forgetPerson` as it is. Do not break a sign-in flow that stores something before the person is known (typed code, link sign-up, consent, return-to-event).

## Part B: keep "who am I" answers 5 minutes
- `src/hooks/useProfileCompletion.ts`: 5 min only when the answer is "complete"; otherwise unchanged (60 s). Every save that can make a profile incomplete or complete must still refresh it.
- Organiser page list (`organiser_home_v1`): 5 min ONLY on the account readers: `components/account/profiles/useProfileSides.ts`, `pages/Account.tsx`, `components/account/BackToMe.tsx`, `modules/dancer-app/gate/AllowedRedirect.tsx`, `gate/options/NoProfileWayOut.tsx`. Keep 60 s while a request is open or there are no pages. Organiser work screens keep 30 s; no global default.
- `modules/dancer-app/gate/useDancerArea.ts`: 5 min when allowed, 60 s when not.

## Part C: skip reads on page load
- `src/hooks/useEventPermissions.tsx`: ask only when the loaded event is a draft or unpublished. An own draft must never flash "unavailable": stay loading until the answer arrives.
- City check (`is_valid_city_slug`, `src/contexts/CityContext.tsx`): seed from the server loader's NORMAL answer (`app/routes/home.tsx`), before the provider's effect runs. Never from the degraded branch, never trust the stored slug. `setCitySlug` behaviour unchanged.

## Out of scope
Access requests, facility list, gcTime changes, file cache headers, event programme headings, account-deletion status, roles stale time, any database change.

## Rules
- A failed read is never stored as an empty or "no" answer. Typed input is never lost on any error.
- Nothing personal is newly written to browser storage. Refetch on tab focus stays on.
- No admin-repo change.

## Files
- src/hooks/useAuth.tsx
- src/lib/personScopedStorage.ts
- src/hooks/useProfileCompletion.ts
- src/components/account/profiles/useProfileSides.ts
- src/pages/Account.tsx
- src/components/account/BackToMe.tsx
- src/modules/dancer-app/gate/AllowedRedirect.tsx
- src/modules/dancer-app/gate/options/NoProfileWayOut.tsx
- src/modules/dancer-app/gate/useDancerArea.ts
- src/hooks/useEventPermissions.tsx
- src/contexts/CityContext.tsx
- app/routes/home.tsx
- the files that define or use the listed query keys, and new tests

## Tests (each must fail on the unfixed code first)
1. Two accounts: session expiry, sign-out in another tab, and A to B swap each leave none of A's queries or stored details, keep B's token, and keep the open public event data.
2. Token refresh and first sign-in resolution clear nothing.
3. Finished profile: no repeat check within 5 min. Unfinished then finished: updates at once.
4. Published event, signed out or in: no permission reads. Own draft: loads, no "unavailable" flash.
5. City page with a server answer: no browser city check. Degraded server answer: browser checks as today.
Run every step of every CI job that applies (see CLAUDE.md), then `npm run pre-ship`, before the last push. PR body from the template, with the "Verified on real data" block and an honest "Not verified".

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: no personal reads are added; public pages keep their data when a session ends.
- No signal: a kept answer still shows; a failed read is never kept as an answer.
- Reload or Back: nothing is kept across a reload; Back after an account change shows none of the first person's data.
- Second save: every save of profile, page list and dancer area still refreshes its key, including the second time.
- Account type: every personal key carries the user id; organiser work screens keep their current freshness.
- Off or not loaded: a dancer area that is not allowed stays at 60 s; while the user is still loading nothing is cleared.
