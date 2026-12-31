# Brief: Flyer inbox card: say only what is true and match the drawing (walk fix for #3951)
Brief-version: 2
Branch: feat/flyer-inbox-w3a
Lane: careful, Opus. Repo 123constante/bachata-website. Existing PR #3951 (head 428d32cb0). Fix on the same branch.
Size: 6 files, 220 lines
Design: branch feat/flyer-inbox-draw (ac7fe4a97), prototype/flyer-inbox/screens/flyer-inbox/ (Card.tsx and the data it is shown with)

## Goal
An admin checking a flyer never reads a false statement on the card, and the card looks like the drawing. Today an independent phone walk at 390x844 found both.

## Proof (independent walk of head 428d32cb0, stand-in server, plus a read of the code)
A flyer naming a guest, and a flyer with a date that is not on the calendar, both say "Everything on the flyer matches the calendar. Only the picture is new." A first-Thursday monthly event says "Every Thursday" and "Save 1 change to every Thursday". Times read "19:00 to 00:00"; drawn "7pm to 12am".

## What main lacks
- No guard on the "Everything matches" line -- grep: notCompared

## Files
- src/modules/organiser/flyer-inbox/Card.tsx
- src/modules/organiser/flyer-inbox/cardData.ts
- src/modules/organiser/flyer-inbox/changePlan.ts
- src/modules/organiser/flyer-inbox/parts.tsx
- src/modules/organiser/flyer-inbox/__tests__/changePlan.test.ts
- src/modules/organiser/flyer-inbox/__tests__/applyCard.test.ts

## What to build
1. "Everything on the flyer matches the calendar" shows only when the read event has notCompared false (inboxApi.ts parseRead already sets it) and there is no date note or date to pick. Otherwise use the card's existing other sentence. No new wording.
2. "every <weekday>" only when the series really runs weekly: at least two of its dates, and the smallest gap between dates is 7 days. Monthly, every second week, or a single date: the existing "every date" wording.
3. Times are SHOWN as drawn ("7pm", "7:30pm", "12am", "to" between start and end). Reuse an existing site formatter if one gives exactly that. The values sent to the server do not change.
4. Match the drawing, taken from the drawn files, where this job's data allows: under the event name the usual day and time ("Sundays, 7pm") for a weekly event, also in the "Which event is it?" rows; rows of a several-events flyer show their date; "Bin" placed as drawn; intro and sent words at the drawn size; the drawn labels ("The older flyer", "Description"). If a drawn item needs data this card does not have, leave it and say so in the PR body.
5. Tests that fail on the current head: the guest flyer and the missing-date flyer do not say "Everything on the flyer matches"; a monthly series does not say a weekday; the time format.

Out of scope, later jobs: the guest row, "Add <date> with this picture", "New event".

## Do NOT touch
Any file not listed, src/modules/organiser/p3/**, shared/**, events/**, supabase/**, workflows, scripts/**, .env*. If a fix needs another file, stop and report.

## Six situations
- Signed out: unchanged, sign-in prompt returns to the same card.
- No signal: unchanged, ticks are kept.
- Reload or Back: unchanged, same card, same words.
- Second save: unchanged, replay answers ok with no second write.
- Account type: unchanged, admin only.
- Off or not loaded: unchanged, standard loading or error state with Retry.

## Done when
One push; append to docs/handover/flyer-inbox-w3a-pr-body.md under "## Walk fix 2" what changed and the checks run; typecheck and the flyer-inbox tests green; last commit subject ends with the [worker-done ...] marker. Do not merge, approve or label.
