# New night part D, fix 2 (PR #3066, branch claude/new-night-d)

Branch already exists with an open PR. Do not open a new one.

1. `git fetch origin main` then `git merge origin/main` (do not rebase). One conflict:
   `src/modules/organiser/p3/new/newNightSheets.tsx`. Part C (#3064, sessions and place sheets) is now on main.
   Keep BOTH: every C sheet and every D sheet (tickets, flyer, video) must still be wired.
2. Fix the type errors (typecheck ratchet fails, base 0):
   - `p3/new/sheetsD.tsx`: TS2345 and TS2322, `string[]` is not assignable to
     `("ticket_link" | "door" | "free" | "bank_transfer" | "cash")[]`. Type the value properly; no `any`, no blind cast
     that would let an unknown string through.
   - `p3/new/__tests__/newNightSheetsD.test.tsx`: TS2554 expected 2 arguments, got 1.
3. No behaviour change beyond the merge. Add a short "fix 2" line to the existing D handover doc.

Verify: `npx tsc -p tsconfig.app.json --noEmit` (or `npm run typecheck`) has 0 errors, and
`npx vitest run src/modules/organiser` passes. A bare `tsc --noEmit -p .` may check nothing here: use the npm script.
