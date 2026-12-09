Branch: claude/organiser-team-guards-b
Size: 5 files, 350 lines max

# Brief: organiser guards B (P383 own organiser page, P371 Stripe half-state card)
Brief-version: 2
Design: owner-picked mockup add-leave.cjs ("2 Tap to ask"), C:/Users/ecual/.claude/plans/organiser-mockups/add-leave.cjs (read only; copy strings quoted below). P371 has no mockup: reuse the existing half/waiting card look, no new design.
Repo 123constante/bachata-website, base main. One PR, UI only, no DB change. Model: sonnet (builder). ONE new switch `organiserGuardsB` (env VITE_ENABLE_ORGANISER_GUARDS_B, default OFF; copy an existing flag's pattern). Flag off = today exactly.

## What main lacks
- P383: src/modules/organiser/p3/v2/OrgSheet.tsx lets you tap Remove on your OWN organiser page on an event that has a second page; the database refuses ("must keep an organiser you own", prod apply_aggregate_write_p5) and the self-serve error map (selfServeErrors.ts, find by grep) has no message for it; copy.ts `removeSelf` is never shown. 10 live events have 2 pages. -- grep: org-own-ask
- P371: src/modules/organiser/p3/r4/r4StripeCardModel.ts r4StripeCardOf returns null when stripeStateOf = 'connected' (charges_enabled === true), so when Stripe still takes charges but payouts_enabled is false, the organiser sees nothing. (Code read, not walked.) -- grep: payouts_enabled === false

## What to build (flag on)
### P383
- OrgSheet: the viewer's own organiser page (a page in `ids` that `myPages` says the viewer owns; if they own several, only protect the LAST owned one still in `ids`) shows NO remove control, but a normal-looking tile with caption `Your organiser page`. Tapping the tile opens an inline box: title `Your organiser page stays on`, text `It is how you run this event. To hand the event over, ask the team.`, one button `Ask the team` (data-testid org-own-ask) that shares/copies `Can you take over <event name>?` with the same navigator.share -> clipboard fallback as defaultShare in src/modules/organiser/edit-in-place/TeamSheet.tsx; cancel shows nothing. Other pages keep today's remove.
- Safety net: the self-serve error map gets a message for the database refusal (find the exact reason string in the RPC/migration call path) so a refusal that still happens reads `You need to keep one organiser page you own. Ask the team to take over.` and selected input is kept.

### P371
- r4StripeCardOf: new kind `'more'` when stripeStateOf is 'connected' BUT row.payouts_enabled === false (strictly false; undefined/null keeps null). Card: title `Stripe needs a few more details`, body `You can still sell tickets. Finish this so you get paid.`, button existing halfButton `Finish setting up`, pct null. Do NOT change stripeStateOf or the sales on/off logic in R4HomeV2.tsx or p3/tickets/data.ts (selling stays on). Wire the new kind into the renderer(s) of R4StripeCard.kind; owner roles only, as today.
- Use existing card/button classes; no new look.

### Tests (new, fail on unfixed code)
OrgSheet own page: no remove, box shows, ask-share called with exact text; other page removable; flag off unchanged; error mapping. r4StripeCardOf: connected + payouts false = 'more'; connected + payouts true or undefined = null; flag off = null; non-owner role = null.

## Files
OrgSheet.tsx, the self-serve error map file, r4StripeCardModel.ts (+ its renderer if needed), the flags file (one line), tests (new or additions). Max 5 files.

## Do NOT touch
.github/**, .env*, migrations, copy.ts (put strings in the touched files), other flags, files not listed.

## Done when
typecheck + lint + touched tests green; flag off proven by a test; PR body lists checks run and what was NOT verified; one push; last commit subject ends with the [worker-done ...] marker from your prompt.
