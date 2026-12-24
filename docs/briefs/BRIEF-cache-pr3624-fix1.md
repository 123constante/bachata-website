# BRIEF: PR #3624 fix 1, complete the public query-root list

Branch: claude/cache-rarely-changing
Fix-of: #3624
Brief-version: 2
Size: 2 files, 150 lines

## What main lacks
- extends: a complete list of public query roots with a test for each one -- grep: PUBLIC_QUERY_ROOTS

Repo: 123constante/bachata-website. Push to the existing branch and PR (head 8984a365e). Do not open a new PR.
Read this brief with `git fetch origin brief/cache-rarely-changing-fix1 && git show FETCH_HEAD:docs/briefs/BRIEF-cache-pr3624-fix1.md`. Never run `gh api`.
The original brief is docs/briefs/BRIEF-cache-rarely-changing.md on brief/cache-rarely-changing.

## The fault (review r1, BLOCK, checked in code)
`PUBLIC_QUERY_ROOTS` in `src/lib/personScopedStorage.ts` leaves out public roots. When a session ends, an open public page drops its data and falls back to its skeleton.

Known missing: dancer-profile, dj-profile, teacher-profile (`src/modules/person-page/reads.ts`, `src/pages/DancerProfile.tsx`, `DJProfile.tsx`, `TeacherProfile.tsx`), public-ticket-types (`src/modules/**/tickets/ticketCheckoutApi.ts`), search-results, people-badges, public-dancer-extras.

## The fix
- Do not stop at that list. Walk EVERY query key in `src/` and `app/`, including keys made by key-builder functions and constants.
- Add each root whose answer is the same for a signed-out visitor and for every signed-in person.
- Before adding a root, read its fetch function. If the answer can hold any viewer-only field (mine, can edit, going, my rating, owner-only contact details), it stays OFF the list, even if most of the answer is public.
- One root used by both a public and a personal read stays off the list.
- In the PR body, list the roots added, and the roots you judged personal that might look public, one line each with the reason.

## Out of scope
The dancer-app patch in docs/handover/, the organiser edit-draft key, page-list freshness after a new page request, any other change.

## Files
- src/lib/personScopedStorage.ts
- src/hooks/__tests__/useAuthPersonChange.test.tsx

## Tests (must fail on the unfixed code first)
Table-driven: every root on the list survives session expiry and an account swap, including each added root. Keep the existing personal-data cases green, and add one for each near-public root you left off.
Run every step of every CI job that applies (see CLAUDE.md), then `npm run pre-ship`, before the last push.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: public pages keep their data when a session ends.
- No signal: a kept public answer still shows.
- Reload or Back: Back after an account change shows none of the first person's data.
- Second save: n/a, no save changes.
- Account type: no viewer-only answer is on the public list.
- Off or not loaded: while the user is still loading nothing is cleared.
