# Brief W7j-fix2 (website): venue add: dropped connection counts as "uncertain" too

Repo 123constante/bachata-website. SAME branch as the open PR #2543: `feat/venue-add-save-timeout` (push new commits on top; do NOT open a new PR, do NOT rebase/force-push). Everything stays behind `VITE_ENABLE_VENUE_ADD` (default OFF).

Size: 2 files, 60 lines (`src/modules/organiser/shared/venueAdd.ts`, `src/modules/organiser/shared/__tests__/venueAdd.test.tsx`).

Owner approved ("build this", 2026-11-28; mockup v2 https://claude.ai/artifact/JUNjaPaSYWgPq5rCEjsxmJ). Source: independent review round 2 of #2543, BLOCK: `docs/review/2543-r2.md` on branch `claude/review-2543-r2` (read it first).

## Fix
1. BLOCK. supabase-js does NOT throw when the connection drops: `rpc()` resolves `{ data: null, error: { message: 'TypeError: Failed to fetch', ... }, status: 0 }`. A gateway 502/503/504 also resolves with `error` set. Today `createVenue` (`venueAdd.ts` ~line 173, `if (res.error) return { kind: 'error', message: saveErrorCopy(res.error.message) };`) returns these WITHOUT `uncertain: true`, so the next "No, it's a different place" tap sends `confirm_new: true` again and can create a second venue.
   Fix: add `status?: number` to the `UntypedRpc` result type; when `res.error` is set and (`res.status === 0` or `res.status === undefined` or `res.status >= 502`), return the error with `uncertain: true`. Other statuses (400/401/403/404/409/500 from Postgres = transaction rolled back) stay clear (no flag). Copy unchanged.
2. Tests (`venueAdd.test.tsx`):
   a. Nearby card -> tap "No, it's a different place" -> RPC RESOLVES `{ data: null, error: { message: 'TypeError: Failed to fetch' }, status: 0 }` -> error shows, typed name kept -> tap again -> second RPC call has NO `confirm_new`.
   b. Same with `status: 504` -> no `confirm_new` on the second call.
   c. Same with `status: 400` (clear error) -> second call still has `confirm_new: true`.
   Run a and b against the current branch head first (must fail) and say so in the PR body.
3. PR #2543 body: change "network throw" to "network error (dropped connection or gateway 5xx)". Keep the "Verified on real data" block.

## Rules
- Run locally `npm run test:unit` (full), `npm run lint`, `npx tsc --noEmit -p .`, `npm run build`; report each result honestly in the PR body (r2 noted none of these were run on the previous push).
- Max 5 files / 400 lines. Touch no other file. HTML entities in JSX text, no raw Unicode punctuation.
