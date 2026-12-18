# BRIEF: price-tier-time review fixes (PR #3491, same branch)

Brief-version: 2
Design: https://claude.ai/artifact/968j9F5nVv6WHB1ekviRje (frozen mockup; this brief changes no screen layout, only the summary day wording and tests)
Size: 5 files, about 60 lines
Repo: 123constante/bachata-website. Base: origin/claude/price-tier-time (PR #3491 open). Branch claude/price-tier-time: add ONE commit on top, push and report. Never merge or approve.
Plan source: plans/FEATURE-price-tier-time.md. Owner 2026-12-18: drop the "Saved before times existed" note everywhere (never built; do not add it). Independent deep review found the items below.

## What main lacks
- Tickets summary shows the right day for a timed early bird tier -- grep: instantToBird

## What to build
0. Write INVENTORY.md first (docs/handover/price-tier-time-fix-inventory.md): the items below with file:line; report coverage count at the end.
1. src/modules/organiser/p3/v2/WaysInSummary.tsx:65,134: lastEarlyMoment uses instantToUntil (London date minus 1), so a tier ending Sat 20 Mar 18:00 reads "until Friday 19 March". Use the date of instantToBird(effectiveFrom) (a tier ending 23:59 or stored 00:00 next day keeps today's wording: "until Saturday 20 March"). Fix the false comment at :64. Update waysInSummary.test.tsx:75-76 and add a case: 18:00 tier shows its own day.
2. src/modules/organiser/p3/v2/__tests__/ticketSheet.test.tsx: new tests use real clock with 2027-03 dates; after 20 Mar 2027 they break (lines ~312, ~338). Use vi.useFakeTimers/setSystemTime to a fixed 2026-12-18 or dates in 2099, like the older tests.
3. Same file ~199-208: test "refused before any write" never taps Done, so its not.toHaveBeenCalled asserts are vacuous: tap Done and assert. Add a test for removing a live (started) step: refused, no delStep call (TicketSheetV2.tsx ~:120 gone.some(isLive)).
4. knip (CI fails: 4 unused exports): remove the `export` keyword from WHOLE_DAY, clockWords, dayWords in EarlyBirds.tsx and birdLocks in TicketSheetV2.tsx (keep them if used inside the file; if a test imports one, import-free alternative or keep export and run `node scripts/check-knip.mjs` to prove).
5. Run src/modules/organiser tests, tsc, check-knip. Handover docs/handover/price-tier-time-fix.md with Verified / Not verified.

FAILURE LIST (tested): 23:59 tier day unchanged in summary; 18:00 tier; legacy 00:00 tier; live step removal.

## Files
- src/modules/organiser/p3/v2/WaysInSummary.tsx
- src/modules/organiser/p3/v2/EarlyBirds.tsx
- src/modules/organiser/p3/v2/TicketSheetV2.tsx
- src/modules/organiser/p3/v2/__tests__/ticketSheet.test.tsx
- src/modules/organiser/p3/v2/__tests__/waysInSummary.test.tsx
- docs/handover/price-tier-time-fix.md (new)
