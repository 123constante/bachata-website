# BRIEF: tix s1 B5 fix round 1 (review 2765-r1)

Brief-version: 2
Size: 2 files, 120 lines
Mockup: screen 2 of https://claude.ai/artifact/SRhNarEzASo7yYcThiCdTG (no look change; behaviour and tests only).
Repo: bachata-website. Branch: claude/tix-s1-b5 (SAME branch, same PR #2765, switch ticketEditorV3 stays OFF). Read docs/review/2765-r1.md on branch claude/review-2765-r1 first.

## What to build
1. MUST FIX: TicketEditor.tsx ~375-377: wrap the promo Suspense in a small local error boundary (reuse src/components/ErrorBoundary.tsx with a fallback if it fits). On failure show a plain retry line inside t-promo ("Promo codes did not load. Tap to try again." with one button that remounts the section); the rest of the editor keeps typed Name/Price/How many and Save still works.
2. MUST FIX tests in promo.matrix.test.tsx: (a) promo create error with section mounted: typed name still there, Save sends only changed keys, untouched save sends no command; (b) promo module throws on load: t-name keeps its typed value, t-save exists, retry line shows.
3. Nit: clear promoAlert when a success note is set and the success note when an alert is set; add a test (fail then succeed shows only the latest).
4. Nit: "manager refusal" test: drive real PromoSection with a mocked not_authorised result, or rename to what it proves. "adds no buttons": count buttons in t-promo outside the mock.
5. Nit: state in the PR body that the paid-ticket check is pricePence>0 || basePence>0 (stepped base price).

## What main lacks
- local error boundary around the editor promo section -- grep: promo-retry

## Files
- src/modules/organiser/p3/tickets3/TicketEditor.tsx
- src/modules/organiser/p3/tickets3/__tests__/promo.matrix.test.tsx

## Rules
Do not change anything else. Run tickets3 tests and src/modules/organiser/__tests__/consistency.matrix.test.tsx locally; both must pass. New tests must fail without the change. HTML entities in JSX, no raw unicode punctuation. Files over 2 KB via scripts/safe-edit.py. Push early. Do not merge. End the final commit subject with the worker-done marker.
