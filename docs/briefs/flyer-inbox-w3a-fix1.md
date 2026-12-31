# Brief: Flyer inbox card: never send an end time on a date with several sessions (review fix for #3951)
Brief-version: 2
Branch: feat/flyer-inbox-w3a
Lane: careful, Opus. Repo 123constante/bachata-website. Existing PR #3951 (head 8024bf4f1). Fix on the same branch.
Size: 5 files, 150 lines

## Goal
An admin saving a flyer time on a night with a class and a party never changes the wrong session's end. Today it can, and the card still says Saved.

## Proof (review docs/review/3951-r1.md on branch claude/review-3951-r1, checked against the live function)
Live `_cmd_occurrence_set_time_p5` picks the latest end with a plain time max(), so 21:00 beats 02:00 and `new_local_end` is written onto the first class. Night 20:00-21:00 class + 21:00-01:00 party, flyer 20:30-01:00, saves class 20:30-01:00 and party 21:30-01:30.

## What main lacks
- No guard on several sessions -- grep: occurrence.set_time

## Files
- src/modules/organiser/flyer-inbox/changePlan.ts
- src/modules/organiser/flyer-inbox/cardData.ts
- src/modules/organiser/flyer-inbox/Card.tsx
- src/modules/organiser/flyer-inbox/__tests__/changePlan.test.ts
- src/modules/organiser/flyer-inbox/__tests__/applyCard.test.ts

## What to build
1. Scope "one date", date with 2 or more sessions (base programme items plus sessions added on that date, cancelled ones not counted): `occurrence.set_time` sends the start and NO end (`new_local_end` null). The server then moves every session by the same amount, so old vs new shown must say exactly that (no promised end).
2. On such a date a flyer whose only difference is the end time cannot be ticked: show the row with the old value and "Change the end time on the event page" with the same "Open the event" link the card already uses. A flyer that changes start and end: the start is tickable, and the same line says the end is not changed here. When the flyer's end differs from old end moved by the start change, never claim the end.
3. A date with exactly one session behaves as today.
4. Tests (must fail on the current head): class + party crossing midnight, start change sends no end; end-only change is not tickable and sends nothing; one-session date still sends start and end.

## Do NOT touch
Any file not listed, src/modules/organiser/p3/**, shared/**, events/**, supabase/**, workflows, scripts/**, .env*. If the session count is not available without another file, stop and report.

## Six situations
- Signed out: unchanged, sign-in prompt returns to the same card.
- No signal: unchanged, ticks are kept; a row that cannot be ticked is never kept as ticked.
- Reload or Back: unchanged, same card, the same row stays not tickable.
- Second save: unchanged, replay answers ok with no second write.
- Account type: unchanged, admin only.
- Off or not loaded: if the date's sessions have not loaded, the standard loading or error state with Retry shows and nothing can be saved.

## Done when
One push; append to docs/handover/flyer-inbox-w3a-pr-body.md under "## Review fix 1" what changed and the checks run; typecheck and the flyer-inbox tests green; last commit subject ends with the [worker-done ...] marker. Do not merge, approve or label.
