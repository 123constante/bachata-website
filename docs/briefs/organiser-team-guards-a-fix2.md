Branch: claude/organiser-team-guards-a
Size: 1 files, 20 lines max

# Brief: organiser guards A FIX 2 (typecheck ratchet red on PR #2944)
Brief-version: 1
Repo 123constante/bachata-website. Continue on branch claude/organiser-team-guards-a (PR #2944). Model: sonnet. Flag stays OFF; no behaviour change. Type-only fix in a test file; no screen change.

## Problem
Typecheck ratchet: base 33 errors, head 35. Two new TS2741 in src/modules/organiser/p3/dash/__tests__/slice2Home.matrix.test.tsx: "Property 'role' is missing in type '{ seriesId: string; canEdit: true; viewOnlyReason: null; seriesEnabled: true; adminLocked: false; audience..." (the raffle series object now has a required `role`). Fix: add `role` (use `null`, or the correct typed value) to the two fixture objects in that test. Do not make `role` optional in the source type unless the source already allows it.

## Done when
`npx tsc --noEmit -p .` shows no new errors vs main in touched files; slice2Home.matrix tests still green; one push on same branch; last commit subject ends with the [worker-done ...] marker from your prompt. Do not touch other files.
