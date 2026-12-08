# Review r2: website PR #2936, fix delta

Size: 1 files, 60 lines

Independent deep review (this code saves votes). Review the delta
`c3af27dbf355813784cff82becb4406deada0f29..76a6b8ddbc6210361f19f8666612a4fb09bd614e`
on branch `claude/dancer-rate-list-s4a`. Change no code.

## What main lacks
A second reading of the fix for: the rate list not showing on live Nights (going switch off, `NightsOff.tsx`), and the
r1 findings N1, N2, N3, N5 in `docs/review/2936-r1.md` (branch `claude/review-2936-r1`). Fix instructions:
`docs/briefs/BRIEF-fix-2936-r1.md` on branch `brief/fix-2936-r1`.

## What to check
1. Both switches: rate switch off leaves NightsScreen and NightsOff exactly as on main. Rate on and going off shows the
   list below the party card with no going database call and no going module loaded.
2. N1 and N2: no held answer is wrongly deleted, kept or sent twice. Sign out or account change during a save.
3. Typed or tapped input is never lost on a failed save.
4. The new tests fail without the fix. The new file `rateListLazy.ts` does not pull RateList into the first load.
5. No raw curly quotes, dashes, ellipsis or middle dot under `src/modules/dancer-app`.

## Files
Write only `docs/review/2936-r2.md`. It must contain, each on one line:
- `## Verdict: PASS` or `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`
- `head 76a6b8ddbc6210361f19f8666612a4fb09bd614e`
Push to branch `claude/review-2936-r2` and stop. Do not open, merge or approve anything.
