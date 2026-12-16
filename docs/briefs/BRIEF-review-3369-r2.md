# Delta review r2: website PR #3369 (several emails C1a, sign-in swap)

Size: 7 files, 600 lines
Design: none (db/docs/ci)

Repo: 123constante/bachata-website. Review only; change no code. PR #3369, branch `claude/several-emails-c1a`, head `c1f92d5b94219c131ec96d368e9d5788a46ee806`. r1 (docs/review/3369-r1.md on branch claude/review-3369-r1) was BLOCK on c445b2f94b4f013b265a6b1ce4e3b39ca9becdde. This is the one delta round.

## Check
1. r1 findings 1, 2, 3, 5 are fixed, and the fixes (Web Locks, lazy gate, 403-or-fresh rule, 15 s limit) add no new way to sign out, lock out or hang a person. For the lock: an ask that never answers must not block other tabs for good.
2. New after the fix worker: `SeveralEmailsGate` mounted in `app/root.tsx` (the live root), and main merged in. Switch OFF must still change nothing and keep the Supabase client out of first load; no SSR or hydration break with the switch ON.
3. CI at head if you can read it; else run vitest for accountSwap, tsc, and check:bundle-budget against origin/main.

## Output
Write docs/review/3369-r2.md. First line names PR #3369 and `head c1f92d5b94219c131ec96d368e9d5788a46ee806`. Second line: `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`. Then a `## Hard-tier: PASS` or `## Hard-tier: FAIL` line. One-line heading per finding. BLOCK only for a finding that signs out or locks out a person wrongly, loses or exposes data, or changes behaviour with the switch off.
