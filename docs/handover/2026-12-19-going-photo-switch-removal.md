# Handover: going photo switch removal (dt_98caeff411ed)

Branch: `claude/going-photo-switch-removal` (from main 21927c2). Brief: BRIEF-going-photo-switch-removal.md v2.

## Done
- Deleted `GoingPhotoSwitch.tsx`; removed its lazy import and Suspense block from `EditScreen.tsx`.
- `show_going_photo` gone from the edit draft, `buildDelta`, `fieldForKey`, `SAVE_KEYS`, the `MyDancerEdit` type, the error label, the fixture and the rpc read. Never sent.
- `GOING_COPY.photoSwitchLabel` / `photoSwitchLine` removed.
- `src/pages/Privacy.tsx`: the going sentence pointed at the removed switch (brief step 6: no "Show my photo when I" left in src/). Now: "Only your first name is shown, plus your photo if your profile is public." Outside the brief's file list; flagged for owner wording check.
- `goingPhoto.test.tsx` replaced: table over the going switch on/off, no photo switch on Edit, Save after a bio edit sends exactly `{ bio }` with no `show_going_photo`.

## Verified on real data
- Shapes surveyed: none (pure removal of a control; no read path changed besides dropping one field).
- Checks run: `npm run typecheck` 0 errors; vitest `src/modules/dancer-app` + `src/modules/going` 136 files / 2901 tests pass; `check:mojibake` clean; grep: no `show_going_photo` under src/modules outside the new test, no old words in src/tests/e2e.
- NOT verified: Edit screen in a real browser (needs sign-in; covered by jsdom only); PR checks; Vercel preview.

## Phone QA
- Sizes checked: 390x844 (local dev server, Playwright).
- Walked: /privacy (new going sentence, no horizontal scroll). /app/me/edit redirects to sign-in locally.
- Not verified: the signed-in Edit screen on a phone.

## Left / next
- PR not opened by the worker: the routine forbids `gh api` and `gh pr` is refused here. Orchestrator/owner opens the PR from this branch; the sections above are written in the required label format for the body.
- Generated Supabase types untouched (column still exists in DB).
