# Brief: top nav v2 W2-fix1 -- three review findings on PR #2560

Branch: claude/top-nav-v2-bar (EXISTING branch, PR #2560 open; fetch it and add commits on top; never rebase or force-push)
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR.
Size: 2 files, ~60 lines
Brief-version: 1

READ THIS BRIEF WITH: `git fetch origin brief/top-nav-v2-bar-fix1 && git show FETCH_HEAD:docs/briefs/top-nav-v2-bar-fix1.md`.
NEVER run `gh api` in this repo (it sits on a permission prompt forever).

## Goal
Design: owner-approved mockup v6 https://claude.ai/artifact/By5MSavbL7xk81BqKzi3qs (unchanged; this fix adds no visible change).
Independent review of PR #2560 (head 5ff27cab0) passed with three findings. Fix all three in this PR.

## What main lacks
- nav v2 header already on the branch, not on main -- grep: GlobalHeaderNavV2
- preload with error handling -- grep: preloadMenuSheet

## Files
- src/components/GlobalHeader.tsx (safe-edit; >2 KB)
- src/components/__tests__/GlobalHeaderNavV2.test.tsx

## What to build
0. Write INVENTORY.md first (do not commit it): every header control and state the three findings touch
   (preload trigger, phone search button, menu button, HeaderSearch wrapper under searchV5 on/off), file:line cited,
   each mapped to the test case that covers it; list GAPs. End your report with the coverage count
   (items covered / total).
1. GlobalHeader.tsx `preloadMenuSheet` (around line 74) calls `void import('@/modules/home-polish/MenuSheet')` with no catch:
   a failed chunk load on a flaky phone throws an unhandled rejection on every hover/focus (reported as client error
   noise) and skips stale-chunk recovery. Change to
   `safeDynamicImport(() => import('@/modules/home-polish/MenuSheet')).catch(() => {})`
   (`safeDynamicImport` from `@/lib/lazyWithRetry`, as used in src/constants/countries.ts:1/34). Keep it a
   dynamic import (no first-load weight). Preload at most once per page load (module-level flag) so repeat
   hovers do no work.
2. Tests: add a navV2 case with `searchV5: false`: the HeaderSearch wrapper has class `contents` (shown on phone,
   not `max-md:hidden`) and `header-search-phone` is absent. Flag off cases stay untouched.
3. Tests: assert `shrink-0` on the phone search button (`header-search-phone`) and the menu button; assert that
   pointerenter AND focus on the menu button start the preload (mock `@/lib/lazyWithRetry` safeDynamicImport,
   expect it called; second pointerenter does not call it again). A rejected preload must not throw (assert no
   unhandled rejection: mock returns `Promise.reject(new Error('chunk'))`, then flush promises).

## Do NOT touch
EventCalendar. Anything else in the header. Flag-off rendering must stay byte-identical to main.

## Done when
`npx vitest run src/components/__tests__/GlobalHeaderNavV2.test.tsx src/components/__tests__/GlobalHeader*.test.tsx` green,
`npx tsc --noEmit -p .` 0 errors in the 2 files, pushed to claude/top-nav-v2-bar, PR #2560 body
"Checks run:" line updated to name the new cases. Handover: a short comment block in the PR body under
"## Fix1" (what changed, head SHA).
