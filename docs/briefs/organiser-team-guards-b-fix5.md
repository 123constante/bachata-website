Branch: claude/organiser-team-guards-b
Size: 2 files, 30 lines max

# Brief: organiser guards B FIX 5 (typecheck ratchet still red on PR #2943)
Brief-version: 1
Repo 123constante/bachata-website. Continue on branch claude/organiser-team-guards-b (PR #2943). Model: sonnet. Flag stays OFF; no behaviour change. Type-only fixes; no screen change.

## Problem
Typecheck ratchet reports new errors. FIRST run `npx tsc --noEmit -p .` and compare with `git stash`-free baseline on origin/main (or the errors in the files below). Fix exactly these:
1. src/modules/organiser/p3/tickets/__tests__/getPaidGuardsB.test.tsx: 6x TS2540 "Cannot assign to 'organiserGuardsB' / 'organiserLookTickets' because it is a read-only property" (lines about 12, 23, 30, 39, 48, 55, 64: every `flags.organiserGuardsB = ...` and `flags.organiserLookTickets = ...`). Same fix as already done in src/modules/organiser/p3/v2/__tests__/guardsB.test.tsx on this branch: `const mut = flags as { organiserGuardsB: boolean; organiserLookTickets: boolean };` once after the imports, assign through `mut.` everywhere, keep assertions and the reset values unchanged.
2. src/modules/organiser/p3/v2/OrgSheet.tsx about line 58: TS2339 "Property 'series' does not exist on type 'MyPage'". `myPages` is `home as unknown as MyPage[]`; `home` (from useSeriesRole) is `HomeOrganiser[]`, which has `series`. Fix: read series from `home` instead of `myPages` on that one line: `home.flatMap((p) => p.series ?? [])...`. Same runtime result. Do not change anything else in the file.

## Done when
`npx tsc --noEmit -p .` shows none of those errors and no new error in touched files; `npx vitest run src/modules/organiser/p3/tickets/__tests__/getPaidGuardsB.test.tsx src/modules/organiser/p3/v2/__tests__/guardsB.test.tsx` green; one push on same branch; last commit subject ends with the [worker-done ...] marker from your prompt. Touch only these two files. Keep CRLF line endings as the files have them.
