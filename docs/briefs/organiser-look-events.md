Branch: claude/organiser-look-events
Size: 4 files, ~300 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: Organiser Events tab in the new look (group 2) behind a new switch, OFF

Owner chose "Keep" on the all-journeys mockup 2026-12-01 (https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, screens 1-2). Contract: `docs/design/organiser-look-arc.md` (branch brief/organiser-look-arc: read it first, esp. sections 1, 2, 4, 5). Work on a NEW branch from `main`. NEVER run `gh api`. Read `.claude/rules/dashboard-look.md` first (it wins over design-density on this screen). Home v2 is the finished example of this look: copy its approach from `src/modules/organiser/p3/r4/R4HomeV2.tsx`.

## What main lacks
- No `organiserLookEvents` switch (grep -rn organiserLookEvents src returns nothing). `R4Events.tsx` (73 lines) still renders the old #C2410C look: an "Add a night" button, This week / Later sections, a Past nights toggle. -- grep: organiserLookEvents

## Files
0. Write INVENTORY.md first (work notes, not committed), BEFORE drawing or building: every field, state and option the Events tab shows today in `R4Events.tsx`, `r4EventsModel.ts`, `EventChoice.tsx`, the admin app, the current Website and the public page, file:line cited, and which the new look keeps, drops or moves; list GAPs. End the PR body with the coverage count (kept+dropped+moved = total).
1. EDIT `src/lib/featureFlags.ts`: add `organiserLookEvents: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_EVENTS === 'true'` with a 2-line comment (OFF = Events exactly as today). Same needs as organiserHomeV2.
2. NEW `src/modules/organiser/p3/r4/R4EventsV2.tsx`: renders the same model `r4EventsOf` gives today (NO new reads, NO model change). All styles INLINE (no css file): white card, 1px #e4dbd2 border, 20px radius, button #f0703a with #1d0a03 text, min-height 52px, kicker #a8461a, big number 72px bold, list rows min-height 56px, light only. Use the existing p3 font.
3. EDIT `src/modules/organiser/p3/r4/R4Events.tsx`: after all hooks, `if (flags.organiserLookEvents) return <R4EventsV2 .../>`. Flag OFF = byte-identical behaviour. Hook order stays stable.
4. NEW `src/modules/organiser/p3/r4/__tests__/r4EventsV2.matrix.test.tsx`: TESTS FIRST (write, run red, then build).

## The faces (mockup screens 1-2)
- Nights coming up (week + later non-empty): hero card, BIG number = count of upcoming non-cancelled nights (week + later), label "nights coming up", button "Add a night" -> `P3_PATHS.createFor(c.page?.id)`. Under it: This week, Later (rows as today: date block weekday + day number, name, `when`/`extra` lines, the existing `row.pill` as the tag, chevron). Past nights row below with count; opens the same past list.
- Nothing coming, has past nights: card "Add your next night" / sub "Nothing coming up. Open a past night to run it again." / button "Add a night"; Past nights row under it.
- Empty (no events): card "Add your first night" / sub "It takes about two minutes." / button "Add a night".
- Loading skeleton, `useNoPageRedirect`, `RemovedToast` and `HomeNotices` behave as today.
- Rows keep every link target exactly as today (`P3_PATHS.event(row.id)`). Cancelled nights stay in the past list as today.

## Must hold
- The count in the big number equals the number of rows shown in This week + Later. One shared fixture test.
- Past, cancelled, draft handling identical to today (same `r4EventsOf`). A list over 100 rows renders all rows the model returns.
- Every empty state says what to do. Typed input not involved.
- Tap targets >= 44px in explicit px (html font-size ~13.5px on phones).
- HTML entities (`&mdash;`, `&rsquo;`, `&middot;`) or `\u` escapes in JSX, never raw Unicode punctuation.

## Do not touch
supabase/**, workflows, scripts/**, .env*, r4.css, r4EventsModel.ts, r4Model.ts, money files, other r4 screens, Teacher/DJ dashboards, the tab bar (group 6).

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/r4` green (paste counts); `npm run typecheck`; `npm run check:mojibake`; lint chain for touched files. PR body from template with a "Verified on real data" block (honest "Not verified": real prod shapes are walked by the orchestrator). Title `feat(organiser): Events tab new look (flag VITE_ENABLE_ORGANISER_LOOK_EVENTS off)`.
