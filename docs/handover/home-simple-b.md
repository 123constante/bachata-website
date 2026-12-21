# Home simple B: handover (hero per state + More row)

Branch `claude/home-simple-a` (PR 3506, on top of job A). Ticket dt_e2aa59e1c5cb. Build commit 12b8114.

## Done
- `R4HomeMatch.tsx`: every face is now the Design 2 hero (`section.r4d2`): payouts (checking / more / not paying / half), sales off, draft (live / no photo), tonight, first job, after, next event, add (first / next), viewer empty, error. Old card + lists + tile + "+ New event" removed from the flag-on screen.
- Order (SD3): payouts (Stripe card or sales off) > go-live draft > tonight door > first job (`useR4Jobs`) > after / next event share > add. Tonight + payouts: payouts wins, door hidden.
- `r4HomeV2Model.ts`: `D2_COPY` (all new copy; "event" wording) and `byDateThenName` (same date: name, then id), used by the model and the screen.
- `R4HomeMore.tsx` (new): "More: drafts, events, your profile" closed by default (`›` / `▴`, aria-expanded). Open: Drafts + Delete (owner only, existing `DeleteDraftSheet` confirm), Coming up + Share (name/date tap to the event page, `›` after date, sold only when known), Your profile N answers left + Finish, "+ New event" quiet outlined only when the hero is not "Add an event". Hidden on the Add face unless there are drafts (spec 07).
- Viewer (role not owner/manager, SD6): no payouts, no draft hero, no jobs, no Add, no Delete, no profile; More shows Coming up only.
- SD7: no sold line when the count is unknown / ticketing off / sales off for the role.
- Tests: `__tests__/r4HomeSimpleB.test.tsx` (23): one per face, priority, same-date sort, sold unknown, viewer, More closed/open, open on a draft, Delete cancelled keeps the draft, error. `homeFixture.flag` and `matchHome.flag` updated to the new look.

## Coverage of the inventory (docs/handover/home-simple-b-inventory.md)
All faces kept. Buttons: all kept except "Next 3 events" list and profile tile, which moved into the More row; "Open door scanner" is now "Open door mode" (spec 14); after sub is "N came in." only (spec 15).

## Verified
- vitest `src/modules/organiser/p3/r4/__tests__/`: 59 files, 2162 tests pass.
- tsc run on 12b8114 (`tsc -p tsconfig.app.json`): 25 errors repo-wide (baseline 106), 0 errors in branch files.
- eslint on touched files: clean. `npm run check:mojibake`: clean.
- Browser walk 390x844 on the fixture route (cases tonight, after, salesoff, draftnight, draftphoto, stcheck, stmore, stpay, More open): gaps match specs (kick→big 27, big→sub 10, sub→button 26, button→link 22, link→More 26, More→panel 14), no horizontal scroll, tap targets 44/48/60 px.

## Not verified
- Shape survey on prod (read-only SQL) not run this session (context budget).
- PR 3506 body not edited (no `gh` allowed in this run); owner/orchestrator should add the Verified / Phone QA lines and the preview URL.
- `/code-review` round not run; `npm run pre-ship`, full `npm run lint` chain and e2e not run.
- Faces 07, 08/09, 10, 21, 27 and viewer not walked in a browser (fixture has no cases for them); covered by unit tests only.
- Stripe return to Home, offline: not tested beyond the read-error face.
- Real phone test.

## Next steps
1. Run the prod shape survey (past only, cancelled only, same-date pairs, viewer roles) and `/code-review` (screen with Delete).
2. Fill PR 3506 body labels; run pre-ship.
