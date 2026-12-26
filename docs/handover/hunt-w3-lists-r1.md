# Handover: hunt wave 3 lists, fix round 1 (PR #3745)

hunt_w3_lists_r1_fixed

Brief: `docs/briefs/hunt-w3-lists-r1.md` on `brief/hunt-w3-lists-r1`. Review: `docs/review/3745-r1.md` on `claude/review-3745-r1`.

## Fixed
- **Finding 1 (blocking).** `/vendors` now has its own `shouldRevalidate` in `app/routes/list.vendors.tsx`: the server loader reruns only when the path changes, so typing a filter makes no `.data` request.
- **Finding 2.** Typing in any of the three filters goes back to page 1.
- **knip.** No finding to fix: `node scripts/check-knip.mjs` passes (539, baseline 539), as in the review. If CI is red again, read the `kind | file | name` lines in its log.
- **Hook lint.** `check-hook-lint.mjs origin/main` flagged how `huntW3Lists.test.tsx` recorded the URL; rewritten, same assertions.

## PR body: add to "Per bug"
- **Review round 1.** `app/routes/list.vendors.tsx` (outside the first brief's file list) ignores the query when deciding to revalidate, so filters in the URL never rerun the loader. Typing a filter goes back to page 1.

## Verified
- The 6 new cases failed before the fix and pass after it (59 of 59 in the two files).
- `npm run test:unit`: 44223 passed, 17 failed in 5 files this branch does not touch (live-database contracts and `tests/integrityCouldNotRun.test.ts`; the review saw the same files fail on main). Run before the test-only URL rewrite; the two affected files were rerun after it.
- `react-router typegen` + `tsc -p tsconfig.app.json --noEmit`: 0 errors. `tsc -p .` compiles no files (a repo hook blocks it).
- knip, dancer-area isolation, mojibake, hook lint: pass.
- `/code-review low`: no findings.
- Browser, `react-router dev` with `VITE_ENABLE_PEOPLE_SSR=true`, 390x844, 13 stub vendors, `.data` set to fail: from `?page=2`, typing "shoes" made 0 `.data` requests, kept the text, showed matches, no error page.

## Not verified
- `npm run lint` is red: 8 of 40 links. The first handover records 8 failing on main too; not re-run on main this round.
- Real database rows, the Vercel preview, CI, a real phone, a production build.
