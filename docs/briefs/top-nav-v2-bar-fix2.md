# Brief: top nav v2 W2-fix2 -- preload must never reload the page (PR #2560)

Branch: claude/top-nav-v2-bar (EXISTING branch, PR #2560 open; fetch it and add commits on top; never rebase or force-push)
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same PR.
Size: 2 files, ~30 lines
Brief-version: 1

READ THIS BRIEF WITH: `git fetch origin brief/top-nav-v2-bar-fix2 && git show FETCH_HEAD:docs/briefs/top-nav-v2-bar-fix2.md`.
NEVER run `gh api` in this repo (it sits on a permission prompt forever).

## Goal
Design: owner-approved mockup v6 https://claude.ai/artifact/By5MSavbL7xk81BqKzi3qs (unchanged; no visible change).
Independent review of PR #2560 at head 55537f9b2 found one AMBER: `preloadMenuSheet` uses `safeDynamicImport`,
which on a stale-chunk error after a deploy RELOADS THE PAGE. A mouse hover or keyboard focus on the menu button
(no click) would then reload the page and lose anything the person typed (owner rule: typed input is never lost).
The real open path already heals stale chunks via `lazyWithRetry`, so the preload must stay silent.

## What main lacks
- nav v2 header on the branch only -- grep: GlobalHeaderNavV2
- once-per-page preload -- grep: menuSheetPreloaded

## Files
- src/components/GlobalHeader.tsx (safe-edit; >2 KB)
- src/components/__tests__/GlobalHeaderNavV2.test.tsx

## What to build
0. Write INVENTORY.md first (do not commit it): every header control and state this fix touches (preload trigger
   pointerenter/focus, preload failure, stale-chunk reload path, flag-off sign-in/account/search wrapper classes),
   file:line cited, each mapped to the test case that covers it; list GAPs. End your report with the coverage count
   (items covered / total).
1. GlobalHeader.tsx `preloadMenuSheet` (around line 75-80): replace
   `safeDynamicImport(() => import('@/modules/home-polish/MenuSheet')).catch(() => {});` with
   `import('@/modules/home-polish/MenuSheet').catch(() => {});` and drop the now-unused `safeDynamicImport` import.
   Keep the once-per-page module flag. Update the comment: a preload never reloads the page; the tap path heals
   stale chunks via lazyWithRetry. If `local/no-bare-lazy-imports` ESLint flags the bare import(), add a
   one-line eslint-disable-next-line with that reason (check with `npx eslint src/components/GlobalHeader.tsx`).
2. Tests: change the preload tests to mock the MenuSheet module import instead of `safeDynamicImport`
   (vi.mock('@/modules/home-polish/MenuSheet', ...) and/or spy), still proving: pointerenter AND focus start the
   preload, a second pointerenter does not, a rejected import does not throw (flush promises). Add one test that
   `attemptChunkReloadOnce` from `@/lib/staleChunk` is NOT called when the preload import rejects with a
   stale-chunk style error (e.g. `new TypeError('Failed to fetch dynamically imported module')`).
3. Tests (flag off, homePolish on): assert the sign-in link, the account link and the search wrapper still carry
   `max-md:hidden` (three class assertions), so a future slip in the flag-off path is caught.

## Do NOT touch
EventCalendar. Anything else in the header. Flag-off rendering must stay byte-identical to main.

## Done when
`npx vitest run src/components/__tests__/GlobalHeaderNavV2.test.tsx src/components/__tests__/GlobalHeader*.test.tsx` green,
`npx tsc --noEmit -p .` 0 errors in the 2 files, eslint clean on the 2 files, pushed to claude/top-nav-v2-bar.
Handover: docs/handovers/top-nav-v2-bar-fix2.md (5 lines: what changed, checks run, not verified).
