Brief-version: 2
Branch: claude/admin-create-draw
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 18 files, about 1300 lines
Design: the frozen drawing on this branch (5fc4ad769), folder prototype/admin-create. Real app parts, made-up data. The build matches it exactly.

# Brief 2: admin creates an event for any organiser; step 1 asks only "How often?"

An admin picks any live organiser (or opens the create link for one), sees "For <name>" on every create step, and the saved event belongs to that organiser only. Step 1 asks one question, "How often?", for organisers and admins alike. The "What's on? Class / Party" question and the pay question are REMOVED from step 1. Step 2 keeps "+ Add a class or party". Typed input is never lost. Non-admins see no picker and no "For" line. No feature switch; undo = revert the PR. No database change.

## What main lacks
- admin has no "Who is it for?" organiser picker on the create flow -- grep: p3-new-who
- create steps do not show which organiser an admin is creating for -- grep: p3-new-for-line
- step 1 still asks for a kind of night instead of "How often?" -- grep: p3-ask-choice
- no component holds the drawn "How often?" step -- grep: WhatAndWhen
- no read of the organiser list for the admin picker -- grep: adminPicker
- no pure helpers turn the step 1 answers into a kind and back -- grep: stepOneModel

## Files
- src/modules/organiser/p3/new/CreateFlow.tsx
- src/modules/organiser/p3/new/CreateStepsV2.tsx
- src/modules/organiser/p3/new/CreateStepsV2.parts.tsx
- src/modules/organiser/p3/new/model.ts
- src/modules/organiser/p3/new/NewNightPage.tsx
- src/modules/organiser/p3/new/useCreateSave.ts
- src/modules/organiser/p3/new/serverDraft.ts
- src/modules/organiser/p3/v2/WeekShell.tsx
- src/modules/organiser/p3/new/WhatAndWhen.tsx (new)
- src/modules/organiser/p3/new/WhoIsItFor.tsx (new)
- src/modules/organiser/p3/new/whoFor.css (new)
- src/modules/organiser/p3/new/forStore.ts (new)
- src/modules/organiser/p3/new/adminPicker.ts (new)
- src/modules/organiser/p3/new/stepOneModel.ts (new)
- src/modules/organiser/p3/new/__tests__/createStepsV2.matrix.test.tsx
- src/modules/organiser/p3/new/__tests__/model.matrix.test.ts
- src/modules/organiser/p3/new/__tests__/stepOne.test.ts (new)
- src/modules/organiser/p3/new/__tests__/createAdmin.test.tsx (new)

## Drawing and spec
- Your design source is prototype/admin-create/screens/admin-create/ on this branch. There is no other spec for you to open: the measured spec (25 cases) is on the owner's PC only, and the window compares your screens with it before release.
- WhatAndWhen.tsx, WhoIsItFor.tsx, whoFor.css and forStore.ts move into p3/new/ under the same names. Change import paths only; small additions are allowed (a flag gate, a real photo), rewrites are refused by a script. Sizes and text come from those files plus the app's own CSS: add no new styling.
- Also read there: CreateRoute.tsx (route logic), ForWeekShell.tsx (the "For" line and Back), index.tsx (entry), data.ts and cases.json (every drawn state).
- Keep the whole prototype/admin-create/ folder in the PR. It is outside the build, but lint reads it.

## Branch
- Rebase claude/admin-create-draw onto origin/main first (an in-memory merge at 31a63a7f0 was clean). Keep the drawing commits. If CreateStepsV2.tsx conflicts, take main's file and re-apply only the drawn sessions line.
- PR #3853 is already open on this branch: update it (title, body), do not open a second one. Push with --force-with-lease after the rebase.

## Screens (drawn words exactly)
- Step 1 (WhatAndWhen) replaces both KindStep (CreateFlow.tsx) and KindTilesStep (CreateStepsV2.parts.tsx) wherever they are step 1, including at=form&step=1. Title "Your event", "New event · step 1 of 4", Cancel to My events. One day only / Repeats / Dates I pick; Repeats offers Every week, Every 2 weeks, Every month. Nothing preselected; Next is off until answered. "Start from a flyer" shows only when flyerReaderOn() is true (add that gate; a flyer read skips the questions as today). "Festival over several days? Coming soon." Course and festival stay coming soon.
- Picker (WhoIsItFor): admin with no valid ?o= sees it. Your own pages first (owner or manager), then A to Z (en-GB), "Your page", town, photo (avatar_url) or initials, search. Not live = greyed "Not live yet", not pickable. Archived and merged not listed. No "add organiser".
- "For" line: port ForWeekShell.tsx into WeekShell (context present = "For <name>", Change, error with role=alert above children; step 1 Back goes to the picker). Without the context WeekShell is unchanged.
- Admin check (useIsAdmin): while isPending show "Checking your access", never the organiser path or the picker. isError: "We could not check your access." + Try again.
- For an admin: skip the start gate, the "Set up your page first" block and the page step in CreateFlow. The organiser is the picker row named by ?o=, never a fallback to the admin's own first page. A non-admin's ?o= behaves as today.
- Stripe nudge and usual-teachers prefill are hidden for an organiser that is not the admin's own page; canSetUpPayouts keeps the real role.
- Back: picker "‹ My events"; step 2 Back returns to step 1 with the same o. Change opens the picker and returns to the same step with the new o.
- The admin bar on the event page is already on main. Build nothing for it.
- Sessions line with no sessions shows nothing (already drawn in CreateStepsV2.tsx). Update the old expectation in createStepsV2.matrix.test.tsx. CreateFlow.tsx keeps its own "Party, no times yet"; name it in the PR body as a wording follow-up.

## Data and saving
- Picker read: organiser_profiles (id, name, avatar_url, city_id, lifecycle_status, is_active); town = cities.name by city_id. Pattern: p3/onboarding/pageApi.ts and searchClaimableOrganisers in organiser/shared/selfServeApi.ts. Only lifecycle live with is_active not false is pickable. Admin RLS already allows the read. Run check:self-serve and keep the read inside its rule.
- stepOneModel.ts: kindFor, answersOf, saveAnswers as in the drawn CreateRoute.tsx. Changing an answer keeps every typed session.
- model.ts: F3: withFirstDate lets the typed date set the weekday for every 2 weeks. A one-day kind is derived from the sessions at save: class only = workshop; class and party = class_party; party only = one_date. Zero sessions: keep today's rule; if none exists refuse with "Add a class or a party first." Course and festival kinds unchanged. Old ?kind= links and kept drafts still open.
- Save: the existing series.upsert, payload organiser_ids = [picked id] exactly; the browser-minted series id means a second save hits the same row.
- Draft keys (p3-create-draft and its :early, :sent, :route) carry the organiser id. A draft is never restored under another organiser. A stored draft with no organiser id, opened by an admin for a picked organiser, is left in storage and not used: "Your earlier draft has no page. Start again." Organisers' own drafts keep working.
- Early server draft runs for an admin on a picked live page: shouldCreateNow takes isAdmin and then allows any role (page live, name non-blank, not created, flag on). Client only; the server already lets an admin. It sits behind the existing organiserDraftV2 flag; add no switch.
- Change organiser: no series row yet = browser draft only, no server call. Row exists = wait for running saves, then series.set_organisers with the complete list via setOrganisersCommand (import it from organiser/shared/selfServeApi.ts). Show the new name only on success; else "Could not change the organiser. This event is still for <old name>."
- Admin saves only: before go live, read event_series_p5 by the series id and compare organiser_ids with the picked id; mismatch stops go live with the same line. Organiser owners skip this read (their RLS does not allow it).
- Admin cover photo for another organiser uses the existing upload path in organiser/shared/flyerModel.ts; show a refusal plainly.
- Errors: "Not saved. Your choices are still here." Picker: "We could not load the organisers." + Try again. A server refusal shows its plain message and keeps the typed text.

## Six situations
- Signed out: sign-in first on the picker, every step, Change and go live; nothing is sent.
- No signal: typed fields and answers stay on screen and in the draft; "Not saved. Your choices are still here."; picker shows its error with Try again; Change keeps the old name; Next on step 1 still works.
- Reload or Back: step 1 answers come back from the draft; drafts restore for the same organiser only; a new organiser name shows only after success; reload before go live re-runs the organiser check.
- Second save: same series id, buttons and Change off while sending, version refreshed after success; step 1 and the picker write nothing to the server.
- Account type: admin gets picker and "For" line; organiser sees only the new step 1 and sessions line; a non-admin's foreign ?o= gives no picker and the server still refuses the save.
- Off or not loaded: picker shows loading bars with rows not tappable; admin check shows "Checking your access"; flyer button hidden when the reader is off; storage off = answers not kept, Next still works.

## Tests (write first; each fails if the behaviour breaks)
- Picker: none, one, 120 rows with search, loading, error, greyed not pickable, order, no add button.
- Admin state: pending, check error, non-admin, known ?o= skips picker, unknown ?o= opens it, admin with no page gets the picker, missing picked row never falls back to own page, Stripe and prefill hidden.
- Flow: Next off until answered, nothing preselected, Back and reload keep answers, Change keeps typed text, another organiser's draft never restored, draft with no organiser id.
- Save: payload organiser_ids exact; Change after early draft keeps one row; read-back mismatch stops go live; owner path does no read; early create for admin with role viewer, not for a viewer organiser, not for a non-live page.
- Step 1: the 3 one-day kinds with their sessions; every week, every 2 weeks (typed date sets weekday, saves), every month, dates I pick; every week after every 2 weeks goes back to 1.
- Old words (stepOne.test.ts): step 1 never shows "What's on", the class/party choice, the pay question, or the kind tiles.

## Prototype checklist
- [ ] Step 1: title, step count, Cancel, three How often choices, three Every choices and note, course line, festival line, Next, flyer button
- [ ] Picker: back link, title, search, no-match line, own-page rows, other rows, greyed rows, loading bars, error with Try again
- [ ] "For" line: name, Change, error line, on every create step
- [ ] Sessions line and "+ Add a class or party" on step 2
- [ ] Every state in cases.json that belongs to the create flow (Add event and drafts are the next job)

End the PR body with a tap table: button | destination | prototype/OLD. Any OLD row = not done.

## Do not touch
- Paths below are under src/modules/organiser/. p3/v2/EditorV2.tsx, AdminBar.tsx, EveryBody.tsx, DatesSheet.tsx, DateTools.tsx, TypeTools.tsx, WhenIsItSheet.tsx, EventStatusSheets.tsx, whenModel.ts, NightBody.tsx, OneOffBody.tsx, AddDateForm.tsx, CancelNight.tsx, CoursePricePage.tsx; p3/screens/; p3/r4/; p3/theme/; p3/door/.
- p3/new/create.css, whenKept.ts, newNightSheets.tsx, sheetsNameDate.tsx; p3/shell/paths.ts; p3/tickets/; p3/you/; shared/selfServeApi.ts (import only).
- The admin organisers page (next job) and the database.

## Checks before the one push
- npm run typecheck, lint, vitest on p3/new; check:p3-refusal-reasons, check:rpc-typing, check:self-serve, check:organiser-hidden-ids:self-test, check:p3-specs-not-skipped, check:mojibake, check:lazy-route-css, check:bundle-budget.
- PR body: Phone QA at 390x844, 360x640 and 320x640 (nothing spills sideways); early-draft flag dependency; organiser owners skip the read-back; "Not live yet" is a screen rule only; no switch. Record minutes and redos.
- The walk with real saves is done by the window, not by you.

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
- Open the PR with `gh pr create` using GH_BOT_TOKEN; NEVER the GitHub MCP create tool (it authors as the owner, who then cannot approve, and apply-migrations refuses). Here PR #3853 already exists: edit it instead.
- Website PR: do not ask for merge outside a merge window; the orchestrator batches.
- Website PR: when several are ready, the orchestrator lists them in merge order and asks the owner to wait for Ready between merges.
- If you touch caching, headers, images, redirects or the router, add a PR-body section Effect on requests reaching Vercel.
- UI PR: follow docs/ui-quality-bar.md. The PR body MUST have a ## Phone QA section: viewport sizes checked, measured results (overlap, tap size, contrast numbers), or NOT RUN with the reason. Add or extend a phone-size (390x844, 360x640) e2e check that fails on the old code. Never ask the owner to test what you could test.
- Never merge or approve. Stop after opening the PR and report.

## Before you start (stop and report if false)
- The admin-create database job (Job 1, admin repo) is applied and merged. It IS: admin#3831, prod migration 20270328100620 admin_flyer_upload (admin flyer upload rule), applied and merged 2026-12-28 19:50Z. This line was added after the first run stopped, so the brief sha differs from the one in your prompt.

Stop after the push and report. You never merge or approve.
