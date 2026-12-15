# Handover: new-night-b fix round 1 (website#3062)

Head: see last commit on `claude/new-night-b`. Flag `organiserMatchCreate` stays off.

## Done (each with a test; fixes 1, 2, 4, 6 fail on the old code)
1. Description x and Escape SAVE (`newNightSheets.tsx`; Escape handled by the sheet, host skips it for full sheets). Name and When still discard.
2. Type change then reload keeps the draft: `NewNightPage.tsx` `bootNight` keeps an unsent stored draft whose kind differs from the route only when a marker (`DRAFT_STORE_KEY:route`, seriesId + route kind) written by this page says so. Another event's draft has no marker, so it is not resurrected. `CreateStepsV2.bootDraft` (flag-off wizard) untouched.
3. Type change after the early create: test added on the sent command. The field sync's `series.upsert` carries `format: 'recurring'` (from `createPayload`). The repeat rule is NOT in the sync; it only goes with Save's `series.set_recurrence` step.
   **NEEDS OWNER:** `OWNER_UPSERT_KEYS` (the server allowlist mirror for an EXISTING series) does not list `format`; only `OWNER_CREATE_KEYS` does. This repo cannot show whether the server ignores, refuses or applies `format` on an existing draft (admin repo owns it). Not guessed; no workaround built. Check admin `_owner` upsert handler before relying on it.
4. Type switch resets sessions that are still the old type's untouched blanks; edited sessions kept (`sheetsNameDate.tsx`).
5. Description textarea `line-height: 24px`.
6. Dialog `aria-label` = Name / When / Description. 44px tap targets kept.

## PR body (could not edit: `gh pr edit` needs GraphQL, `gh api` forbidden for this worker)
## Verified on real data
- Shapes surveyed: none (no data reads; sheets edit a local draft). Draft shapes covered by tests: blank, named, edited sessions, other event's stored draft.
- Checks run: vitest newNightSheetsB + newNightPage (26 pass; 5 new tests fail on old code); check:mojibake; tsc -p tsconfig.app.json: 0 errors in p3/new.
- NOT verified: server accepting `format` on an existing draft (see 3); full CI jobs; lint chain.
## Phone QA
- Sizes checked: none.
- Walked: nothing in a browser.
- Not verified: 390x844 walk of the sheets (Description x/Escape, When type change, reload).

## Not verified
Browser walk, preview URL, PR checks, pre-ship, `scripts/prepush-check.mjs` (absent). tsc run on 88fd9f8: 0 errors in branch files (25 elsewhere, baseline).
