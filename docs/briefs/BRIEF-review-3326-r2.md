# BRIEF: independent review r2 of PR 3326 at head 07aa43a (shared session cookie adapter fixes, flag off, not wired)
Brief-version: 2
Branch: claude/review-3326-r2
Lane: careful, Fable. Repo 123constante/bachata-website. One PR. Review lane, read-only on code. Context cap 30%.
Size: 1 files, 60 lines
Design: none (no screen change)

## Goal
Review PR 123constante/bachata-website#3326 at head 07aa43a (full: 07aa43aea7621c8447979a9a36df7cd2fe158fc0; git rev-parse origin/claude/shared-session-s1). Sign-in code, deep review. Round 1 (the r1 review file on branch origin/claude/review-3326-r1) returned BLOCK on dee074e5d for B1 and B2. This head claims to fix B1, S2, S3 second bullet, S4. B2 and S1 are deliberately left to slice 2 (markSignedOut on explicit sign-out).

## What main lacks
- Review file for PR 3326 r2 -- grep: review3326r2marker

## Files
- docs/review/3326-r2.md (new)

## What to build
1. Run git diff dee074e5d 07aa43aea (2 files) and read all of src/lib/sharedSessionStorage.ts.
2. Check each claimed fix by re-running the r1 reproduction as a vitest case in a scratch file (never committed): B1 two-tab sign-out then sign-in; S2 cookie 123 and {} keep the www localStorage session; S3 torn read-back deletes nothing; S4 MAX_CHUNKS = 2 and the 3824-byte real-shape session still stored.
3. Look for new breakage the fixes cause: flag off still zero cookie writes; non-site hosts zero writes; stale-tab removeItem still keeps a newer cookie; the S2 shape check does not reject a real session shape (access_token, refresh_token, user, expires_at); a garbage cookie is still deleted without throwing.
4. Confirm B2 and S1 are not silently worse and are listed for slice 2 (handover doc or PR body: say if not listed).
5. Mutate (rolled back, never push): remove the B1 line; say which test goes red. Remove the S2 shape check; same.
6. Run only: npx vitest run src/lib/__tests__/sharedSessionStorage.test.ts ; npx tsc --noEmit -p . ; npm run check:mojibake ; node scripts/check-flag-expiry.mjs

## Do NOT touch
Any file except the review file. Never merge, approve or apply.

## Done when
Write the review file named under Files. First lines of the header MUST name "PR #3326" and "head 07aa43a". Include the marker review3326r2marker. Then exactly one "## Verdict: PASS | PASS WITH NITS | BLOCK" and "## Hard-tier: PASS|FAIL", findings with file:line, then Verified / Not verified. One-line headings only. Commit subject ends "[worker-done <ticket>]". Push only claude/review-3326-r2. Stop after the push and report.
