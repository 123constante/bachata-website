# S2.5a: owner-only Delete on My events Draft rows, behind `organiserDraftV2` (OFF)

Owner fact is NOT a gap: the delete RPC's own owner test is "owner of ANY page that runs the event" (`_is_entity_member('series', ...)` reads the event's page list), and `organiser_home_v1` lists an event under a page exactly when that page runs it, with the caller's role on THAT page. So Delete shows when the caller owns any page that lists the row (read from the cached home_v1), never from the selected page's role alone. One open item for the owner: the onboarding write-door guard (GAP 1 below).

PR: NOT OPENED by the worker. This run's rules forbid `gh api`, and `gh pr` is refused here. Open it from branch `claude/organiser-s2-5a-delete-draft` using the body below.

## Summary
- `src/modules/organiser/p3/data/deleteDraft.ts` (new): `organiser_delete_draft_v1` call, the error map, and invalidation of `['organiser-home']` on success and on every "list refreshes" error.
- `src/modules/organiser/p3/r4/DeleteDraftSheet.tsx` (new): "Delete this draft?" sheet with three states: confirm, running (disabled, one call), failed ("Try again"; Keep still closes).
- `src/modules/organiser/p3/r4/R4EventsV2.tsx`: a Delete button on Draft rows the caller owns (flag ON), outside the open-the-editor link. Adds the "Only the owner can delete a draft." note under the lists, the "Draft deleted." line (a live region), deleted rows hidden until the home re-read lands, and a state reset when the page changes.
- `src/modules/organiser/p3/r4/r4EventsModel.ts`: one new field, `draft: boolean`. No old field changed.
- `src/modules/organiser/p3/r4/__tests__/deleteDraft.matrix.test.tsx` (new): 342 cases.
- Switch OFF: `del` is undefined, so every row renders the same Link as on main. No note, no line, no sheet. A test checks that the OFF HTML does not change with the owner fact and has no S2.5a node. The existing `r4EventsV2.matrix` tests pass unchanged.
- The dead `NightSheet` delete button in `p3/events/EventsView.tsx` is left alone, to stay inside the 5-file budget.
- Delete shows only on the V2 Events look (`organiserLookEvents`). The older R4Events look gets no Delete.
- Size: 5 src files, about 385 lines.

## Inventory
| # | Fact | Where | Finding |
|---|---|---|---|
| a | Draft row build | `r4EventsModel.ts:40` `r4EventRowOf`; `R4EventsV2.tsx` `Row` and `Section` | Fields: id, name, when, extra, pill{word,tone}. Now also `draft` (lifecycle === 'draft'). The name is never blank on the row: a blank name becomes `L.noName` ("No name yet", `home.ts:112`), and the sheet maps it back to the blank-name words. |
| b | Per-event owner fact | RPC body (prod `pg_get_functiondef`): `_is_entity_member('series', id, uid, ['owner'])`, which checks that the user owns a page that runs the event. `organiser_home_v1` joins a page to its events by the same rule and sends `role` per page (owner wins); `selfServeApi.ts:44` `HomeOrganiser.role` | Covered. The owner set = events listed under any home_v1 page whose role is owner. Read from the cached home query, falling back to the selected page. Contributors never appear in home_v1 (owner or manager only), so they get no button. |
| c | Confirm-and-remove pattern | `screens/StatusSheet.tsx:195` (`removeCommand` = lifecycle archived); `data/dates.ts:376` invalidates `ORGANISER_HOME_KEY` | Copied: the `Sheet` primitive, a busy lock, and invalidation of `ORGANISER_HOME_KEY`. |
| d | RPC caller and P0001 map | `data/scopeAsk.ts:12-13` (narrow `Rpc` caller for an RPC not in the generated types); `shared/selfServeErrors.ts:152` `SESSION_ENDED` (the existing signed-out words) | Reused both. Codes are matched by prefix (`not_a_draft: ...`). |
| e | Shape survey | prod, read-only SELECT | See "Verified on real data". |
| f | 100-row API cap | `fetchOrganiserHome` (`selfServeApi.ts:77`) | home_v1 returns ONE jsonb value, not a row set, so the PostgREST 100-row cap does not cut it. Largest login: 204 events, all listed. Test: 101-row lists. |

covered 6 of 6, GAP 1:
- GAP 1 (CI): `check:onboarding-write-doors` names `organiser_delete_draft_v1` as a write RPC that is neither gated nor allow-listed. The fix is in the ADMIN repo (gate it, then add it to `gated`) or in `scripts/onboarding-write-doors.json` (`expected_pending` or `not_event_writes` with a reason). That is outside this brief's 5 files, so it was not done. main is already red on this link with 10 other names.

## Failure list (test names in deleteDraft.matrix.test.tsx)
- Offline delete: `offline delete`
- Delete twice quickly: `one tap = one call; double tap = one call; ...`
- Two phones delete the same draft: `two phones delete the same draft (second sees it gone)` (series_not_found)
- Draft put live between list and delete: `draft put live between list and delete` (not_a_draft)
- Owner removed mid-session: `owner removed from the event mid-session` (permission_denied)
- RPC 40P01 or timeout: `RPC 40P01 (deadlock)`, `RPC timeout (57014)`
- Home query fails or is slow after delete: `home query fails or is slow after delete: the row stays gone this visit`
- Delete the last draft: `delete the last draft (only row): the empty state returns`
- Switch OFF mid-session: flags are build-time constants and cannot change in a session. Covered by the OFF cases of the matrix and `switch OFF renders what main renders`.
- Reload while the sheet is open: `reload while the sheet is open: nothing was sent`
- Owner fact missing: matrix rows `draft / unknown / *` (no button, note shown)
- Also: `signed out`, `a new sheet clears the old success line; another page chosen closes the sheet`, `owner fact across pages ...`

## Verified
- Matrix: 342 cases pass. Run against the code WITHOUT the change (only the new data file present so the test can import it): 39 failed, 299 passed. The ones that fail are every "button present", sheet, and error case. The ones that pass are the "no button" rows, as expected on main.
- `npm run test:unit -- src/modules/organiser/p3`: 300 files, 10212 passed, 2 skipped (run before the review fixes). r4 folder after the fixes: 37 files, 937 passed.
- Typecheck `npx tsc -p tsconfig.app.json --noEmit` (the project typecheck; `tsc -p .` compiles nothing here): 0 errors in the whole app.
- `npm run check:mojibake`: clean.
- Lint chain: 4 links red. `check:no-social-word`, `check:rpc-typing` and `lint:architecture` fail only on files this branch does not touch. My comment hit on `lint:architecture` was fixed and is 0 now. `check:onboarding-write-doors` is red on main with 10 names, plus this RPC (GAP 1).
- Browser walk with Playwright and the organiser route fake (`tests/e2e/helpers/organiserFake.ts`), flags ON, at 390x844, 360x844 and 430x844. Covered: no horizontal scroll, both Delete buttons 48px high and inside the screen, font-weight 700, sheet words, a 40P01 refusal giving the failure words and "Try again", then success giving "Draft deleted." and the row gone, and still gone after a reload. A 60-character name with no spaces wraps. The throwaway spec was not committed.

## Not verified
- PR not opened and per-job CI not read (`gh api` forbidden for this run). No Vercel preview URL recorded.
- No real signed-in delete on prod. The RPC was read, never called (the connector is read-only).
- Not on a real phone.
- The `/code-review` round (1, medium) ran. Fixed: the note now counts only rows on screen, owner across pages, the success line resets, page-switch reset, and a live region. Not done: clearing the stored event choice when the deleted draft was the chosen event (the home re-read drops it); and the reviewer's view that the red outlined button breaks dashboard-look rule 2 (the brief gives those exact mockup values).

## Verified on real data
- Shapes surveyed: prod `stsdtacfauprzrdebmzg`, read-only, counts only. Events by status: draft 15, live 78, paused 5, ended 27, archived 656, pending_review 0, rejected 0. Drafts per login (owner or manager): 0 drafts 18 logins, 1 draft 3, 2+ drafts 4, max 14. Logins whose only events are drafts: 0. Drafts with a blank name: 0. Dateless drafts: 2. Longest draft name: 50 characters. Login and draft pairs: 36 as owner, 14 as manager only (these see the note, no button). Drafts run by 2+ pages: 0. Drafts with no page: 0. Largest login: 204 events (home_v1 is one jsonb value, so no 100-row cut).
- Checks run: deleteDraft.matrix (342 cases, 39 fail on unchanged code), the p3 unit suite, tsc, check:mojibake, the lint chain (results above), and a Playwright walk at 390/360/430 against the organiser fake.
- NOT verified: a real delete on prod (read-only connector). A real phone. Vercel preview.

## Phone QA
- Sizes checked: 390x844, 360x844, 430x844 (Playwright Chromium against the organiser route fake, flags ON).
- Walked: My events with 2 drafts (one with a 60-character name with no spaces) and 2 live events, the Delete tap targets, the sheet, a refused delete showing the failure words and Try again, a successful delete showing "Draft deleted." with the row gone, then a reload with the row still gone. No horizontal scroll at any width.
- Not verified: a real phone, the Vercel preview, iOS Safari.

## Next steps
1. Open the PR from `claude/organiser-s2-5a-delete-draft` with this body. Add the preview URL.
2. Owner decides GAP 1: gate `organiser_delete_draft_v1` on onboarding in admin, or list it in `scripts/onboarding-write-doors.json`.
3. S2.5b (Home Drafts box) is a separate brief.
