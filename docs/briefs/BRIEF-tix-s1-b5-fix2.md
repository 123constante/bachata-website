# BRIEF: tix s1 B5 fix round 2 (review 2765-r2)

Brief-version: 2
Size: 2 files, 100 lines
Mockup: screen 2 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG (no look change; behaviour, tests, PR body).
Repo: bachata-website. Branch: claude/tix-s1-b5 (SAME branch, same PR #2765, switch ticketEditorV3 stays OFF). Read docs/review/2765-r2.md on branch claude/review-2765-r2 first.

## What to build
1. MUST FIX: TicketEditor.tsx:27-42 + ~390: the promo retry does not reload a failed chunk (the PromoSection element is built by the parent, so it keeps the old cached-rejected lazy). Make PromoBoundary own the lazy: hold the lazy component in the boundary state, create a fresh one with loadPromo() on retry, and render it through a render prop (render={(C) => <C organiserId=... seriesId=... onSay=... onAlert=... />}). Delete the module-level mutable `let PromoSection`. Keep the Suspense inside.
2. MUST FIX test in promo.matrix.test.tsx: add a test where the dynamic import REJECTS on first load (e.g. vi.doMock with a factory that throws first, then resolves), tap promo-retry WITHOUT touching any input, and assert the promo section appears. It must fail against head c1e7a2f. Typed name stays through failure and retry. Keep the existing tests.
3. MUST FIX PR body (#2765): rewrite the body (save to body.md, run both check scripts per worker rules). State: paid check is `pricePence > 0 || basePence > 0` (stepped base price); a deploy-stale chunk still triggers the app-wide one-time reload via lazyWithRetry (existing behaviour); fill the Verified on real data and Phone QA blocks honestly (not walked at 390x844 is allowed under Not verified).
4. Nit: give the retry button min-height 44px and padding via a small class (px values, e.g. .tix3-retry in ticketList.css; add that file to the change). Import PROMO_LOAD_FAILED in the test instead of hard-coding.

## What main lacks
- boundary-owned lazy retry -- grep: loadPromo

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx
- src/modules/organiser/p3/tickets3/__tests__/promo.matrix.test.tsx
- src/modules/organiser/p3/tickets3/ticketList.css (retry button size only)

## Rules
Do not change anything else. Run tickets3 tests and src/modules/organiser/__tests__/consistency.matrix.test.tsx and npx tsc --noEmit -p . locally; all must pass. HTML entities in JSX, no raw unicode punctuation. Files over 2 KB via scripts/safe-edit.py. Push early. Do not merge. End the final commit subject with the worker-done marker.
