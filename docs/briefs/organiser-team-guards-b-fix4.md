Branch: claude/organiser-team-guards-b
Size: 1 files, 20 lines max

# Brief: organiser guards B FIX 4 (typecheck ratchet red on PR #2943)
Brief-version: 1
Repo 123constante/bachata-website. Continue on branch claude/organiser-team-guards-b (PR #2943). Model: sonnet. Flag stays OFF; no behaviour change. Type-only fix in a test file; no screen change.

## Problem
Typecheck ratchet fails: 5 new TS2540 "Cannot assign to 'organiserGuardsB' because it is a read-only property." in src/modules/organiser/p3/v2/__tests__/guardsB.test.tsx (lines about 25, 26, 65, 80, 81, 91, 93: every `flags.organiserGuardsB = ...`). `flags` is a readonly object.
Fix: use the same pattern as src/modules/organiser/p3/__tests__/teamGuardsA.test.tsx on main: `const mut = flags as { organiserGuardsB: boolean };` once near the top (after the imports), then assign through `mut.organiserGuardsB = ...` everywhere. Restore the original value in afterEach as that file does (`const flagWas = mut.organiserGuardsB;`). Keep every assertion unchanged.

## Done when
`npx tsc --noEmit -p .` shows no TS2540 in guardsB.test.tsx and no new errors vs main in touched files; guardsB tests still green (npx vitest run src/modules/organiser/p3/v2/__tests__/guardsB.test.tsx); one push on same branch; last commit subject ends with the [worker-done ...] marker from your prompt. Do not touch other files. Keep CRLF line endings as the file has them.
