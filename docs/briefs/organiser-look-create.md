Branch: claude/organiser-look-create
Size: 5 files, ~380 lines
Brief-version: 2
Model: sonnet
Lane: careful

# WEBSITE: New event as the 4-step create in the new look (group 3, part A) behind a new switch, OFF

Owner: "I want the exact build as the mockup" and "keep every working control as extra rows in the same look" (2026-12-01). Mockup of record https://claude.ai/artifact/81DGfam5pKXTUdjZJmKX5q, screens 3-6 (source: scratchpad `organiser-look-all.html`, lines 140-147). Contract: `docs/design/organiser-look-arc.md` (branch brief/organiser-look-arc: read sections 1, 2, 4, 5). Work on a NEW branch from `main`. NEVER run `gh api`. Read `.claude/rules/dashboard-look.md` first. Finished example of the look: `src/modules/organiser/p3/r4/R4EventsV2.tsx` (tokens below are the ones it uses). Part B (steps 2-3 content) is a separate brief; this part builds the switch, the 4-step shell, step 1 and step 4.

## What main lacks
- No `organiserLookCreate` switch and no step shell: create is one long form (`FormStep` in `CreateFlow.tsx`, 634 lines) with rows and sheets, plus `KindStep`/`PageStep`. -- grep: organiserLookCreate

## Files
0. Write the inventory first (work notes, not committed in code; commit it as `docs/design/organiser-look-create-INVENTORY.md`), BEFORE building: every field, state, sheet and option the create flow has today (`CreateFlow.tsx`, `model.ts`, `useCreateSave.ts`, `sheets.tsx`, `SessionsSheetLook.tsx`, `FlyerStart.tsx`, the admin app create, the public page), file:line cited, and which the new look keeps, moves or drops; list GAPs (mockup does not draw it but today works: repeat rules, sessions and teachers, prices, payments, ticket link, description, cover photo, raffle, venue search, Start from a flyer, page picker with 2+ pages). Nothing may be dropped. End with the coverage count.
1. EDIT `src/lib/featureFlags.ts`: `organiserLookCreate: import.meta.env.VITE_ENABLE_ORGANISER_LOOK_CREATE === 'true'` with a 2-line comment (OFF = create exactly as today).
2. NEW `src/modules/organiser/p3/new/CreateStepsV2.tsx`: the shell. Header "Step N of 4" as the top-bar text, Back control (step 1 back = Events), one question per screen, ONE big button at the bottom ("Next", last step "Go live" plus a quiet "Save as draft"). Holds the SAME `CreateDraft` state, `useCreateSave`, `rowProblems`/`draftBlock`/`liveBlock` and cover handling that `FormStep` holds today (extract a small hook from `FormStep` only if needed; behaviour identical). Step is kept in the URL (`?step=1..4`) so Back and reload work; typed input is never lost when a save fails or the person goes Back.
3. In the same file or `CreateStepsV2.parts.tsx` (max one extra file): Step 1 "What kind of night?" tiles in the mockup look (`choice`: bordered 1px #e4dbd2, radius 15, bold label + 13px hint, selected = 2px #f0703a border) for one_date, weekly, workshop ("Festival or workshop"), then a quiet row "More kinds" listing monthly, class_party, other_dates, and the Coming soon ones disabled with their reason. Step 4 "Ready to go live?": plain-words summary built from `whenLine`, `priceLine`, `sessionsLine`, venue name (uses the same model helpers; no new copy that points at a control not on screen), big button "Go live" -> `save.run(true)`, quiet "Save as draft" -> `save.run(false)`, blocking reasons from `liveBlock`/`draftBlock` shown above the button, every failure state of `useCreateSave` shown as today (partial, details, discardFailed, onboarding gate sheet).
4. EDIT `src/modules/organiser/p3/new/CreateFlow.tsx`: after all hooks, `if (flags.organiserLookCreate)` render `CreateStepsV2` instead of `FormStep`; `KindStep` is replaced by step 1 under the flag only. Flag OFF = byte-identical behaviour, hook order stable. Steps 2 and 3 in this part render the EXISTING form rows for details (name, when, place) and tickets (price, payments, ticket link, places) inside the new shell under the same Next button, unstyled changes only (part B restyles them).
5. NEW `src/modules/organiser/p3/new/__tests__/createStepsV2.matrix.test.tsx`: TESTS FIRST (write, run red, then build). Cases: flag off renders today's form; flag on step 1 shows the 3 tiles + More kinds; Back keeps typed name; Next disabled with a reason when step incomplete; Go live and Save as draft call the same `series_command_p5` payload as today (assert via the existing save test helpers); a failed save keeps all typed input; untouched draft sends no command; 2-page organiser still gets the page pick.

## Tokens (exact, same as Events)
muted text #5f5248; headline 28px/700 line-height 1.15; sub text 16px #5f5248; button radius 15px, 17px/600, min-height 52px, bg #f0703a, text #1d0a03; quiet button: white, 1px #e4dbd2 border, same size; accent text on white #a8461a; border #e4dbd2; page white; tap targets >= 44px in explicit px (phone html font-size ~13.5px); light only; HTML entities (`&mdash;`, `&rsquo;`) in JSX.

## Must hold (contract section 2)
Same save command, same fields, same order. Same reads. Saving an untouched record sends no command. Routes and deep links (`?kind=`, `?o=`, `?at=`, flyer handoff, `LANDED_PARAM`) keep working. Every empty state says what the person can do.

## Do not touch
supabase/**, workflows, scripts/**, .env*, `useCreateSave.ts` save logic, `model.ts` rules, money files, other organiser screens, the tab bar (group 6), Teacher/DJ dashboards.

## Done when
Tests written first and seen red; then `npx vitest run src/modules/organiser/p3/new` green (paste counts), `npm run typecheck`, `npm run check:mojibake`. PR body from template with a "Verified on real data" block and an honest "Not verified" (real shapes are walked by the orchestrator). Title `feat(organiser): New event 4-step create in the new look (flag VITE_ENABLE_ORGANISER_LOOK_CREATE off)`.
