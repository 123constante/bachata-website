# Fix one failing unit test on PR #3218 (branch claude/evfest-top)

Size: 1 files, 3 lines
Design: none (test-only change, no screen change)

## Problem
CI unit-shard 2/4 at head 5c147fd35: `src/modules/organiser/p3/r4/__tests__/r4NightFlag.test.tsx` fails to load:
`No "zonedFormatterFactory" export is defined on the "@/lib/londonDate" mock`.
The new festivalDays import chain needs more of `@/lib/londonDate` than the mock provides.

## Change (only this file)
Line 10: make the mock partial, keeping the real module and overriding only `londonTodayKey`:

```ts
vi.mock('@/lib/londonDate', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-12-01' }));
```

## Done
- That test file and `r4NightFestival.test.tsx` pass with vitest.
- No other file changes. Commit on claude/evfest-top.
