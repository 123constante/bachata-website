Branch: claude/organiser-look-create-b
Size: 3 files, ~250 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: New event steps 2 and 3 restyled in the new look (group 3, part B), behind the same switch (still OFF in prod)

Owner: "I want the exact build as the mockup" and "keep every working control as extra rows in the same look" (2026-12-01). Part A (#2696, merged) built the switch `organiserLookCreate`, the 4-step shell `CreateStepsV2.tsx`, step 1 and step 4. Steps 2 and 3 there still use the old classes (`p3-card`, `p3-in`, `Row`, `p3-btn`). Restyle them to the mockup. NEW branch from `main`. NEVER run `gh api`. Read `.claude/rules/dashboard-look.md` and `src/modules/organiser/p3/new/CreateStepsV2.parts.tsx` (tokens `LOOK`, `headline`, `sub`, `bigBtn`, `quietBtn`, `whyLine`, `Shell`). Finished example of the look: `src/modules/organiser/p3/r4/R4EventsV2.tsx`.

Mockup of record (screens 4 and 5, https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q):
- Step 2 "Name and date": headline, then four labelled fields in this order: Name, Date, Doors, Place. One big button "Next". Typed text is kept if saving fails.
- Step 3 "Tickets": headline, two choice tiles (selected = 2px #f0703a border): "Free, with a list" ("People reserve a place") and "Paid tickets" ("People pay online"), then a field "Places", then "Next". Free by default. Paid needs payouts set up.
Field look: label 13px #5f5248 above, input min-height 52, radius 15, 1px #e4dbd2 border, 17px text, white. Tokens as part A: headline 28px/700 lh 1.15, muted #5f5248, accent text on white #a8461a, button radius 15 / 17px/600 / min-height 52 / bg #f0703a / text #1d0a03, quiet button white with 1px #e4dbd2, tap targets at least 44px in explicit px, light only, HTML entities or `\u` escapes in JSX (never raw Unicode punctuation).

## What main lacks
- Steps 2 and 3 are in the old class look, not the mockup look. -- grep: p3-steps-details

## Files
0. Write INVENTORY.md first, BEFORE drawing or building: extend `docs/design/organiser-look-create-INVENTORY.md` with a "Part B" section listing every field, state and option on steps 2 and 3 (name, venue sheet, date or dates list, repeat row, sessions row and flyer ticks, cover photo, price sheet, ticket link, description row, raffle switch), taken from the current Website code (`CreateStepsV2.tsx`, `CreateFlow.tsx`, `sheets.tsx`), the admin app create and the public event page, file:line cited, each marked "kept, restyled" with where it sits, GAPs listed (mockup does not draw it but it works today). End with the coverage count. NOTHING may be dropped. A control the mockup does not draw stays as an extra row in the same look, below the drawn fields.
1. EDIT `src/modules/organiser/p3/new/CreateStepsV2.tsx`: step 2 body: headline "Name and date"; Name field; the date control (single date input, or the dates list for `kind.when === 'dates'`, same behaviour); "Doors" shown as the Sessions summary row (same sheet, same `Party, no times yet` label); Place = the Venue row (same sheet). Then extra rows in the same look: Repeats (when repeating), flyer ticks, Cover photo. Step 3 body: headline "Tickets"; the two tiles map onto the existing price model: "Free, with a list" = free with a list (same as picking Free in `PriceSheet`), "Paid tickets" = opens the existing `PriceSheet` (Stripe nudge, payouts gate unchanged); "Places" field = the existing places value the price sheet holds; extra rows: Price (summary + Change), Ticket link, Description, Raffle switch. All existing `data-testid`s stay.
2. EDIT `CreateStepsV2.parts.tsx` (or add helpers there): small `Field`, `ChoiceTile`, `LookRow` components in the tokens above. Max one extra component file, only if parts.tsx gets over 300 lines.
3. EDIT `__tests__/createStepsV2.matrix.test.tsx`: TESTS FIRST (red, then green). Cases: step 2 shows Name/Date/Doors/Place in that order; typing a name then Back and forward keeps it; step 3 default is "Free, with a list" selected; tapping "Paid tickets" opens the price sheet and shows the Stripe nudge when payouts are not set up; Places field changes the saved places; every existing testid in steps 2-3 still resolves; save payload unchanged (same `series_command_p5` body as today); a failed save keeps typed input. Existing tests stay green.

## Must hold
Same save command, same fields, same order, same reads. Saving an untouched record sends no command. Leave guard rules from #2696: only step 1 Back/Cancel, top-bar Cancel and tab close open the sheet; Back on steps 2-4 just goes back. Every empty state says what the person can do. A control that cannot work is disabled with a reason.

## Do not touch
supabase/**, workflows, scripts/**, .env*, `useCreateSave.ts`, `model.ts`, `CreateFlow.tsx`, `sheets.tsx` logic, money files, other organiser screens, the tab bar (group 6), Teacher/DJ dashboards.

## Done when
`npx vitest run src/modules/organiser/p3/new` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. PR body from template with a "Verified on real data" block and an honest "Not verified" (the orchestrator walks real saves). Title `feat(organiser): New event steps 2-3 in the new look (flag VITE_ENABLE_ORGANISER_LOOK_CREATE off)`.
