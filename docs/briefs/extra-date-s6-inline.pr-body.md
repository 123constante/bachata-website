## Summary
- What changed? The "+ Add a date" button (flag `organiserExtraDate`, off) no longer floats. It sits in the page under the date heading, after the reason line when one shows. `.adf-fab` drops `position: fixed`, `right`, `bottom`, `z-index` and `box-shadow` and gains `display: block; width: fit-content; margin: 0 0 12px`. On the non-shell page a `margin-left: 16px` lines it up with `.adf-why`. `.adf-fab-bar` and `.adf-pad` are deleted, the `aboveBar` prop is removed, and the "floating" comments are fixed.
- Why was it needed? Owner click 2026-12-14: the floating button covered the "Change" link. It now covers nothing.
- Any notable implementation decisions? The button's look (height, padding, radius, colours, type) is unchanged, with no copy or logic changes. Brief: `docs/briefs/extra-date-s6-inline.md` (branch `brief/extra-date-s6-inline`).

## Scope
- [x] Only the 3 files the brief names (`addDate.css`, `AddDateForm.tsx`, `EditorV2.tsx`), plus this PR body file.
- [x] No unrelated redesign or unrelated feature additions.

## Supabase Source of Truth
- [x] N/A: CSS/prop change, no reads or writes changed.

## Privacy Gates (Hard Requirement)
- [x] N/A: no public profile or contact paths touched.

## Visibility & Access
- [x] N/A.

## UX & System Consistency
- [x] Button look unchanged. Placement is in the page, aligned with the reason line on both page modes.
- [x] Measured at phone sizes (see Phone QA).
- [x] N/A registry.

## Validation Evidence
- [x] N/A grep checks (no contact paths).
- [x] `npx tsc -p tsconfig.app.json --noEmit`: 0 errors, the same as main. `npx vitest run addDate extraDate removeExtra`: 6 files, 219/219 passed. `npm run check:mojibake`: clean. `/code-review` (low): no findings.
- [x] Manual QA notes: see Phone QA.

## QA Examples (Must Fail / Must Pass)
- Must pass: the button is `position: static`, scrolls with the page, and overlaps no link, heading or the night body.
- Must fail: any fixed or floating button over the "Change" link.

## Reviewer Sign-off
- [ ] Owner approval.

## Verified on real data
- Shapes surveyed: (read-only, counts) prod `event_series_p5` by lifecycle x weekly: live weekly 40 (button shown and enabled), draft weekly 3 and paused weekly 2 (button disabled with the reason line), archived weekly 15, one-offs 722 in total (no button). `event_occurrence_p5.added_by_hand` = 1 row in prod. Placement does not depend on any data value, only on the enabled or blocked state.
- Checks run: `addDateForm.test.tsx` covers the status table (live / draft / paused / ended / none) by testid, unchanged and green. tsc 0 errors. vitest addDate/extraDate/removeExtra 219/219. check:mojibake clean. Measured Playwright walk at 390x844 and 360x640, built from the real `v2.css` + `eventShell.css` + `addDate.css` and the editor's DOM order, in shell (`evs-page`) and non-shell modes, enabled and blocked. In all 8 cases the button is `position: static`, 132x52, its left edge equals the reason line's text edge, it overlaps no link, heading or night body, and it moves with scroll.
- NOT verified: no walk of the live organiser editor with a signed-in prod-shaped account (the editor needs auth and the flag on). Full `npm run pre-ship`, e2e smoke and phone suite were not run locally. No preview-URL or real-phone check.

## Phone QA
- Sizes checked: 390x844 and 360x640
- Walked: organiser event editor date view (extra-date button), as a measured Playwright harness built from the real CSS files and editor DOM order. Shell and non-shell page modes, enabled (live) and blocked (draft/paused, reason line shown). Checked position, alignment with the reason line, no overlap with the "Change" link, heading or night body, and that it scrolls with the page.
- Not verified: the real signed-in editor on a preview deploy, a real phone, and the add-date form sheet opening (unchanged by this PR).
