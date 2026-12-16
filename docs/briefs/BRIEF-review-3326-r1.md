# BRIEF: independent DEEP review r1 of PR 3326 at head dee074e (shared sign-in cookie adapter, slice 1)
Brief-version: 2
Branch: claude/review-3326-r1
Lane: careful, Fable. Repo 123constante/bachata-website. One PR. Review lane, read-only on code. Context cap 30%.
Size: 1 files, 60 lines
Design: none (no screen change)

## Goal
Review PR 123constante/bachata-website#3326 at head dee074e (full: dee074e5ddd005660d196e3ba4eb11e060f8c5ed; git rev-parse origin/claude/shared-session-s1). It adds src/lib/sharedSessionStorage.ts: a supabase-js storage adapter that keeps the sign-in session in a cookie shared across www and every event subdomain, behind switch `sharedSession` (off), NOT imported anywhere yet. SIGN-IN code: deep review. Plan: docs/briefs/BRIEF-shared-session-s1.md on brief/shared-session-s1 (read with git fetch origin brief/shared-session-s1 && git show FETCH_HEAD:docs/briefs/BRIEF-shared-session-s1.md). Never run gh api.

## What main lacks
- Review file for PR 3326 -- grep: review3326r1marker

## Files
docs/review/3326-r1.md

## What to build
1. Read the WHOLE diff: git diff origin/main...origin/claude/shared-session-s1 (5 files). Name every file in the review.
2. Attack inputs, run each as a vitest case in a scratch file you do NOT commit (or reason with file:line) and cite the result per item:
   a. flag off: behaves exactly like localStorage (all three methods), no cookie ever written.
   b. host previews / localhost / vercel.app: never writes a Domain attribute.
   c. sign-out on a subdomain or www, then www load: NOT signed back in from its old localStorage copy (bc_out blocks it). Then a NEW sign-in clears bc_out.
   d. two tabs: tab B holds an old refresh token, its refresh fails and auth-js calls removeItem: must NOT delete a newer shared cookie.
   e. mixed-generation chunks (reader sees half of a write): no false sign-out, nothing deleted.
   f. missing chunk / garbage value / JSON that does not parse: treated as signed out, cleaned, no throw.
   g. cookies blocked (write then read-back fails), localStorage throwing, document undefined (SSR): never throws, falls back.
   h. subdomain with an old checkout session and a cookie session for a different account: cookie wins.
   i. size: session larger than 4 chunks, and the measured 3824-byte real-shape fixture vs header limits.
   j. non sb-*-auth-token keys pass through to localStorage untouched (code-verifier keys etc).
   k. SECURITY: a session cookie that is JS-readable and sent to every host under .bachatacalendar.co.uk including media.* and any subdomain. List what could read it and the cheapest mitigation; do not block on the design (owner accepted S1-S16) but report it.
3. Check the switch: src/lib/featureFlags.ts and scripts/flag-expiry.json (expiry 2026-12-30), `node scripts/check-flag-expiry.mjs`.
4. Run: npx vitest run src/lib/__tests__/sharedSessionStorage.test.ts ; npx tsc --noEmit -p . ; npm run check:mojibake.
5. Mutate (rolled back, never push): remove the stale-tab guard in removeItem; say which test goes red. If none, that is a finding.

## Do NOT touch
Any file except the review file. Never merge, approve or apply.

## Done when
Write the review file named under Files. First lines MUST name "PR #3326" and "head dee074e" and a line `Reviewed head dee074e5ddd005660d196e3ba4eb11e060f8c5ed.`. Then exactly one "## Verdict: PASS | PASS WITH NITS | FAIL" and "## Hard-tier: PASS|FAIL", findings with file:line, then Verified / Not verified. One-line headings only. Commit subject ends "[worker-done <ticket>]". Push only claude/review-3326-r1. Stop after the push and report.
