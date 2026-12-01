Branch: claude/organiser-home-v2
Size: 4 files, ~200 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Organiser Home v2 FIX round 1 (continue PR #2687, flag stays OFF)

Design (owner-approved mockup v2): https://claude.ai/artifact/HiMLDAe9q85p9hzCQm3iAo (screens 1-5). Continue on the EXISTING branch `claude/organiser-home-v2` (head a5662f9, PR #2687). Do NOT open a new PR; push to this branch. NEVER run `gh api`. Read `.claude/rules/dashboard-look.md`, `docs/briefs/organiser-home-v2.handover.md` (on the branch) and the original brief `plans/BRIEF-organiser-home-v2.md` if you can reach it. An independent deep review FAILED the PR for the two HIGH items below; fix all 6.

## What main lacks
- `src/modules/organiser/p3/r4/R4HomeV2.tsx:26-43` + `r4HomeV2Model.ts:66`: the "Next 3 nights" list takes ONE next night per event (fetchDoorNight(id, null)). A single weekly event shows one row that repeats the card.
- `R4HomeV2.tsx:71` + `r4HomeV2Model.ts:74`: when the nights read fails (`c.error`, no rows) the model returns face "none", so an organiser WITH nights sees "Add your first night / No nights yet".

## Files
1. (HIGH) List = next 3 nights across all events, built from `useP3Home` `series.next_dates[]` (`src/modules/organiser/p3/data/home.ts:81`: `occurrence_id`, `occurrence_date`, `lifecycle_status`). Drop cancelled, drop dates before today, drop draft series, sort soonest first, take 3. Count per row = `fetchDoorNight(seriesId, occurrence_id)` `totalCount` (same call as the Tickets tab, `R4Tickets.tsx:81`). Failed read = no count (never 0). Add a weekly-series case (1 event, 5 dates -> 3 rows) to the model table test.
2. (HIGH) When `c.error` and no rows: render ONLY the error card with "Try again" as the one big button (as flag-off Home guards with `!c.error` before EmptyHome). Never show the "none" face on an error. Add a render test.
3. (MED) While the Stripe read is pending (`stripe.query.isPending`) render a same-size card skeleton, not the selling face (no layout jump to the sales-off card). Stripe read FAILED stays "treated as sales on".
4. (LOW) Tonight with a draft next night: "Open door scanner" is disabled with a reason ("Publish this night first.").
5. (LOW) `r4HomeV2Model.ts:79,87,92,95`: raw curly apostrophes and middle dots in string literals must become JS escapes (backslash, u, 2019 and backslash, u, 00b7), or HTML entities in JSX. No raw non-ASCII punctuation.
6. (LOW) Tests: add render tests for the tonight face, the day-after face, one button navigation, and one "same fixture for list count and Tickets-tab count" test (one fixture, both read through fetchDoorNight).

## Must hold
Flag OFF = Home byte-identical behaviour (do not touch R4Home.tsx hook order). No money. Tap targets >= 44px explicit px. Inline styles, light only. HTML entities / `\u` escapes, no raw curly quotes. Typed input is not involved.

## Do not touch
supabase/**, workflows, scripts/**, .env*, r4.css, r4Model.ts, money files, other r4 screens, Teacher/DJ dashboards, `src/modules/tickets/__tests__/ticketPickerB1.test.tsx` (3 tsc errors there already exist on main).

## Done when
Tests written first and seen red; `npx vitest run src/modules/organiser/p3/r4` green (paste counts); typecheck shows no NEW errors; `npm run check:mojibake` clean; eslint on touched files. Update the PR body "Verified on real data" block honestly (prod shapes are walked by the orchestrator). Handover file `docs/briefs/organiser-home-v2.handover.md` updated.
