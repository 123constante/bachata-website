# Handover: keep rarely-changing reads longer

Brief: `docs/briefs/BRIEF-cache-rarely-changing.md` (branch `brief/cache-rarely-changing`).

## Done in this PR
- Part A: personal queries and stored details go when a known signed-in person becomes nobody or
  somebody else (`src/hooks/useAuth.tsx`, `src/lib/personScopedStorage.ts`). User id added to the keys
  my-roles, my-role-intent, my-role-details, my-lineup-appearances, my-profile-progress,
  my-teach-requests, series-workspace, date-detail.
- Part B: profile completeness 5 min when complete; organiser page list 5 min on `useProfileSides`,
  `Account.tsx` and `BackToMe.tsx`.
- Part C: event permission reads only for a hidden event; home loader's city answer seeds the browser.

## Left out, needs an orchestrator decision
`check:dancer-area-isolation` (required) fails any PR that changes `src/modules/dancer-app/**` together
with files outside its seam list, and `src/pages/Account.tsx` is on its protected list. The brief names both sides.
So the dancer-app half is finished, tested and saved as `cache-rarely-changing-dancer-app.patch`:
- `useDancerArea` 5 min when allowed, 60 s when not (with a test);
- `AllowedRedirect` and `NoProfileWayOut` use the 5-minute page list;
- user id in profile-match-candidates and party-unread.

Next step, after this PR merges: `git apply docs/handover/cache-rarely-changing-dancer-app.patch` on a new
branch, delete the patch, open the PR. It depends on `accountPagesStaleTime` from this PR and touches only
dancer-app files. Until then those screens behave as before; the clearing in Part A already covers their keys.

## Known limits
- Page-scoped organiser keys (e.g. org-event-workspace, occurrence-programme, organiser-team) carry the page
  or event id, not the user id. They are dropped when the person changes.
