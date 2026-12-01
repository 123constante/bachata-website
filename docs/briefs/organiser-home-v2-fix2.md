Branch: claude/organiser-home-v2
Size: 3 files, ~40 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Organiser Home v2 FIX round 2 (PR #2687, flag stays OFF): full weekday and month names

Design (owner-approved mockup v2): https://claude.ai/artifact/HiMLDAe9q85p9hzCQm3iAo . Continue on the EXISTING branch `claude/organiser-home-v2` (head bfa9473, PR #2687). Do NOT open a new PR. NEVER run `gh api`. Review PASSED round 1; CI unit-shard 1/4 is red for ONE reason below.

## What main lacks
- CI fails `src/modules/organiser/__tests__/consistency.matrix.test.tsx` "G1: one date reads the same ... full weekday and month (B-S1)": expected [ 'p3/r4/r4HomeV2Model.ts' ] to deeply equal []. `r4HomeV2Model.ts:55-60` (`WD`, `MO`, `dayOf`, `fullOf`) builds short dates ("Fri 23 Oct"); house rule is FULL weekday and month names everywhere. Read that test (lines ~170-200) first: it shows which date helpers the other screens use and what the test scans for.

## Files
1. `src/modules/organiser/p3/r4/r4HomeV2Model.ts`: stop hand-building short dates. Reuse the existing shared helpers the G1 test names (e.g. `shortDate` in `@/modules/organiser/home/homeView`, `dayLabel` in `@/modules/organiser/shared/dateList`) so every date on the card kicker and list rows reads exactly like the rest of organiser (full weekday + month, e.g. "Friday 23 October"). If a helper needs `today`, pass the model's `today`. No new copy of date formatting.
2. `src/modules/organiser/p3/r4/__tests__/r4HomeV2Model.matrix.test.ts` and `r4HomeV2.matrix.test.tsx`: update expected strings to the full names (red first, then green).
3. Run the WHOLE organiser unit folder, not only r4: `npx vitest run src/modules/organiser` and confirm `consistency.matrix.test.tsx` is green. Check no other file in `src/modules/organiser/p3/r4/` added by this PR hits another G1/consistency scan.

## Must hold
Flag OFF behaviour unchanged. No money. Keep all round-1 fixes. HTML entities / `\u` escapes, no raw curly quotes.

## Do not touch
supabase/**, workflows, scripts/**, .env*, r4.css, r4Model.ts, money files, other r4 screens, `consistency.matrix.test.tsx` itself.

## Done when
`npx vitest run src/modules/organiser` green (paste counts), typecheck no NEW errors, `npm run check:mojibake` clean. Last commit subject ends with the done marker from the ticket. Update `docs/briefs/organiser-home-v2.handover.md`.
