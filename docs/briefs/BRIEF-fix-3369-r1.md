# Fix website PR #3369: review r1 blocks (several emails C1a sign-in swap)

Size: 5 files, 250 lines
Design: none (logic fix; screens unchanged)

Repo: 123constante/bachata-website. Work and push ONLY on the PR's branch `claude/several-emails-c1a` (head c445b2f94b4f013b265a6b1ce4e3b39ca9becdde); this overrides any other branch instruction. Do not open a new PR. Read the review first: `git fetch origin claude/review-3369-r1` then `git show FETCH_HEAD:docs/review/3369-r1.md`.

## Fix
1. Switch OFF must cost nothing: in src/App.tsx load AccountSwapGate lazily behind `flags.severalEmails` (the repo's `lazyWithRetry` pattern, null fallback). No static import of the gate or of src/lib/accountSwap.ts from anything on first load. Prove: `npm run build && npm run check:bundle-budget`, and compare home's direct pullers of vendor-supabase with origin/main (must be the same).
2. Two tabs: one ask per browser, not per page. Wrap the run in `navigator.locks.request('account-swap', ...)` (fall back to today's behaviour if `navigator.locks` is missing). Inside the lock re-read the current session; if its user id is no longer the one being asked about, return 'none'. A tab that loses must never sign out a session that another tab just stored. Test with two module instances sharing storage.
3. Old session plus server error must keep the session: sign out only when the sign-in is fresh or the status is 403. One test per status (401, 429, 500, 503) on an old session.
4. Screen "opening" must not hang: give verifyOtp a 15 s limit that goes to the failed path. Test it.

Leave nits 4, 6, 7, 8 alone.

## PR body
The body still has TO FILL lines; fill them from docs/handover/several-emails-c1a.md plus what you verified, and update that handover (add the facts from this fix).
