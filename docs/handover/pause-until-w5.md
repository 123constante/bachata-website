# Handover: pause-until W5 (year rule + wording to mockup v4) — dt_9486c301c204

Branch `claude/pause-until-w5`, base origin/main 832d109. Inventory: docs/handover/pause-until-w5-INVENTORY.md.

## Done
- `longDay(key, today)` next to shortDay (eventStatusModel.ts): year when the year differs from London today's year
  OR more than 183 days ahead; naive civil-day maths on the keys (no Date/Intl for the rule).
- Applied: sheet quick-pick subs, chosen-date line, kept target, blocked title + list, paused card head, changed toast,
  public banner (via `backOnLongLabel`, which imports the same longDay).
- Public banner flag ON: "On hiatus · PAUSED" bold line, no separate chip, "Back on <longDay>." or the old fallback line.
  Flag OFF: same DOM as main (test pins the text).
- Paused card header: series name bold, then "Every <Weekday> · Paused" from ownerWeeklyRule, else "Paused".
- Sheet default button already "Pick when it is back" (unchanged).
- Tests: new src/modules/organiser/p3/v2/__tests__/pauseUntilW5.test.tsx (18), two W2/W3 tests updated from no-year to year.

## Date tile on a paused page (brief item 2 check)
Prod survey: the one paused weekly series has 53 SCHEDULED future nights (2026-12-16..2027-12-15), so pausing does
not cancel future occurrences. BentoPage hides the dates ladder on paused (BentoPage.tsx:477) and the server headline date
for a paused series is a past one (_p5_series_has_past_public_date_v1). NOT verified in a browser: the local SSR could not
reach Supabase from the sandbox and api.vercel.com is blocked by the network policy, so I could not confirm on a rendered
page whether a hero date tile shows a coming night. No code change made for this; needs a phone/preview look.

## Verified
- Shapes surveyed (prod, read-only counts): 2 paused series: 1 recurring weekly (1 weekday, 53 future scheduled nights,
  no back_on row), 1 one_off (no rule, no back_on row). series_pause_return_v1 has 0 rows for paused series.
- vitest src/modules/organiser/p3/v2 + src/modules/event-page/bento: 1935 passed.
- tsc run on 3548f9a: 0 errors in branch files.
- npm run check:mojibake: clean. eslint on touched files: 1 error at BentoPage.tsx:283 (pre-existing, not in this diff).

## Not verified
- Browser walk at 390x844 (local SSR fetch fails in sandbox; Vercel preview URL unreachable: needs owner: Vercel access).
- Whether the event page chunk grows: EventPausedBanner now imports eventStatusModel (tree-shaken in theory); perf-budget
  CI job not run locally (no build run).
- PR not opened: ticket forbids gh api, the only working GitHub path here. Body ready in docs/handover/pause-until-w5-PR-BODY.md.
- Full npm run lint chain and pre-ship not run.

## Next steps
1. Open the PR from claude/pause-until-w5 with docs/handover/pause-until-w5-PR-BODY.md as the body.
2. Walk the preview at 390x844 with VITE_ENABLE_PAUSE_UNTIL=true on the paused weekly series; check the hero date tile.
3. GAPs 1-3 in the inventory (go button, paused-since line, calendar aria-label) if the owner wants the year there too.
