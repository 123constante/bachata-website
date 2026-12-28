Brief-version: 2
Branch: feat/admin-create-entrances
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 11 files, about 400 lines
Design: the frozen drawing, folder prototype/admin-create (on main once the create-flow job is merged).

# Brief 3: admin entrances to the create flow, and the admin's unfinished drafts

An admin's "New event" buttons open the create flow with no organiser preset, so the picker appears. Each live organiser on the admin organisers page gets "Add event" for that organiser. That page also lists unfinished drafts the admin started for others. Non-admins see nothing new. No feature switch; undo = revert the PR. No database change.

Start only after the create-flow job (claude/admin-create-draw, PR #3853) is merged to main. Cut this branch from that main. Never a fix/ branch. The brief is on brief/admin-create-entrances.

## What main lacks
- no "Add event" button on a live organiser row of the admin organisers page -- grep: admin-add-event
- admin cannot see the unfinished drafts they started for organisers -- grep: admin-drafts
- no read of the admin's own draft series -- grep: adminDraftsApi
- "New event" buttons always preset a page, so an admin never reaches the picker -- grep: useNewEventPath

## Files
- src/modules/admin-organisers/AdminOrganisersPage.tsx
- src/modules/organiser/p3/r4/R4Home.tsx
- src/modules/organiser/p3/r4/R4Events.tsx
- src/modules/organiser/p3/r4/R4EventsV2.tsx
- src/modules/organiser/p3/r4/R4EventsMatch.tsx
- src/modules/organiser/p3/r4/R4HomeMatch.tsx
- src/modules/organiser/p3/r4/R4HomeV2.tsx
- src/modules/organiser/p3/shell/useNewEventPath.ts (new)
- src/modules/admin-organisers/AdminDrafts.tsx (new)
- src/modules/admin-organisers/adminDraftsApi.ts (new)
- src/modules/admin-organisers/__tests__/adminEntrances.test.tsx (new)

## Screens
- Source: prototype/admin-create/screens/admin-create/index.tsx and AdminDrafts.tsx. AdminDrafts.tsx moves to modules/admin-organisers/ unchanged except imports (a script refuses a rewrite); it only shows, the read is in adminDraftsApi.ts. The measured spec is on the owner's PC only; the window compares against it.
- "Add event" (live organisers only, inside the organiser row), opens P3_PATHS.createFor(organiser id):
  <button type="button" className="mb-2 h-11 w-full rounded-md border text-sm font-medium" data-testid="admin-add-event">Add event</button>
- Drafts list sits above the organiser search box. "Unfinished drafts"; each row: event name, "For <organiser> · Started today", linking to P3_PATHS.event(seriesId). Other days read "Started 12 Dec". No drafts = nothing shown.
- One shared hook, useNewEventPath: returns (pageId) => admin ? P3_PATHS.create : P3_PATHS.createFor(pageId). While the admin check is pending or failed, use createFor(pageId). Use it at every createFor call in the six r4 files. Button labels unchanged.
- Leave alone on purpose: links that name one page (tickets "create one for this page", the "Add an event" after joining a page) keep their ?o=.

## Data
- event_series_p5 where lifecycle_status = 'draft' and created_by = the admin's uid, newest first: id, name, organiser_ids, created_at. The existing admin read policy allows it. Read only.
- Organiser names from organiser_profiles. Leave out drafts for the admin's own pages (owner or manager).
- Admin check: useIsAdmin (isAdmin is true only when known).
- List fails to load: "We could not load your drafts." + Try again.

## Six situations
- Signed out: sign-in first, as the page does today.
- No signal: drafts show "We could not load your drafts." + Try again; a button still opens the create flow; nothing is sent from these screens.
- Reload or Back: the list reloads; no write.
- Second save: n/a because these screens only read and link.
- Account type: admin only for the list, "Add event" and the picker route; everyone else's buttons go where they go today.
- Off or not loaded: while the admin check or the read is loading, show no list and use today's button path; never the picker.

## Tests (each fails if the behaviour breaks; all in adminEntrances.test.tsx)
- Hook: admin -> create with no o; non-admin, pending and error -> createFor(pageId).
- Non-admin sees no "Add event" and no drafts.
- "Add event" opens createFor with that organiser's id; no button on a non-live organiser.
- Drafts: only this admin's drafts, none for their own pages; each row links to its own series; empty shows nothing; load error shows Try again.
- Words exact: "Add event", "Unfinished drafts", "We could not load your drafts.", "Try again".

## Prototype checklist
- [ ] "Add event" on each live organiser row
- [ ] "Unfinished drafts" heading and rows above the search box
- [ ] Each draft row's tap opens that event
- [ ] Admin "New event" buttons on home and events open the picker

End the PR body with a tap table: button | destination | prototype/OLD. Any OLD row = not done.

## Do not touch
- Paths below are under src/modules/organiser/. All of p3/new/, p3/v2/, p3/screens/, p3/door/, p3/tickets/, p3/you/, p3/shell/paths.ts, shared/selfServeApi.ts.
- The database. No admin_users row for anyone.

## Checks before the one push
- npm run typecheck, lint, vitest on admin-organisers, p3/r4 and p3/shell; check:self-serve, check:mojibake, check:bundle-budget.
- PR body: Phone QA at 390x844, 360x640 and 320x640 (nothing spills sideways). Record minutes and redos.
- The walk is done by the window, not by you.

## Dispatch checklist
PR BATCHING (docs/pr-batching-policy.md)
- ONE branch, ONE PR for this whole job. Push ONCE when finished.
- No follow-up PR for your own mistakes: fix them on this branch first.
- Migration? Include the fixture refresh and contract test in this same PR.
- DB test seeds: use tests/helpers/seed.ts, never raw INSERT into shared-key tables (cities). Find your migration by /^\d{14}_<slug>\.sql$/, never by a 9999 prefix or a copied placeholder version (npm run check:db-test-seeds).
- Docs / handover / memory / CI / test-only changes belong in this PR.
- CI on GitHub: Migration Proof / Header / Drift Check start by themselves on a migration PR; the rest runs only when the PR has the label run-ci. Run every CI step yourself and report it in the PR body.
- New migration file: name it with the REAL UTC timestamp from `node scripts/next-migration-version.mjs` when you write it. No 9999 placeholder (red), no renumber step; out-of-order versions are fine when replay proof passes.
- Migration PR: never push the branch twice for one slice (every push re-runs Migration Proof). Leave the Shape survey and Undo SQL / Forward-only sections blank unless you must write them: CI fills them. Never add run-ci yourself.
- Checkpoint progress in the PR description, not in extra pushes.
- If the PR would be under ~50 lines, stop and tell the orchestrator.
- PILOT (trial from 2026-10-08, judged after two batches; not binding until the owner adopts it):
  - Feature? You should fill in docs/templates/feature-sheet.md before building and put it in the PR. States come from docs/generated/event-shape-catalogue.md.
  - Bug fix? You should include the test/check that would have caught it, show it failing on the unfixed code, and name it in the PR body (agent-policy.md).
- Open the PR with `gh pr create` using GH_BOT_TOKEN; NEVER the GitHub MCP create tool (it authors as the owner, who then cannot approve, and apply-migrations refuses).
- Website PR: do not ask for merge outside a merge window; the orchestrator batches.
- Website PR: when several are ready, the orchestrator lists them in merge order and asks the owner to wait for Ready between merges.
- If you touch caching, headers, images, redirects or the router, add a PR-body section Effect on requests reaching Vercel.
- UI PR: follow docs/ui-quality-bar.md. The PR body MUST have a ## Phone QA section: viewport sizes checked, measured results (overlap, tap size, contrast numbers), or NOT RUN with the reason. Add or extend a phone-size (390x844, 360x640) e2e check that fails on the old code. Never ask the owner to test what you could test.
- Never merge or approve. Stop after opening the PR and report.

## Before you start (stop and report if false)
- The create-flow job is merged to main and the admin-create database job is applied.
- No open branch is editing AdminOrganisersPage.tsx.

Stop after the push and report. You never merge or approve.
