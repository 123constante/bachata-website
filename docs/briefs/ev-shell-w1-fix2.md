# Fix round 2: website#3080

Size: 3 files, 40 lines

Work ON the existing branch `claude/ev-shell-w1` (PR #3080). Do not open a new PR.
Files: `src/modules/organiser/p3/v2/EventShell.tsx`, `v2/eventShell.css`, `v2/__tests__/matchEventShell.flag.test.tsx`.

1. **Every view drops the organiser's `?ref=`.** `EventShell.tsx` around line 90 makes the Every-view link from `pub.href` and ignores `sheetLink`. Instead: start from `sheetLink` (else origin + `pub.href`) and remove only the `occurrenceId` query parameter. Test: with a `sheetLink` carrying both `ref=abc` and `occurrenceId=x`, the Every-view share sheet link keeps `ref=abc` and has no `occurrenceId`. The test must fail on the current head.
2. **Bottom space counted twice.** `v2.css:30` already pads `.r4-main` by `--tabbar-h` (= footer height) plus safe area. In `eventShell.css` set the `.evs-page` bottom padding to `16px` and delete the `:has(.evs-why)` padding rule.
3. A two-line reason makes the draft footer about 116px: `.p3-frame:has(.evs-why) { --tabbar-h: 120px; }`.

Update any existing test that asserts the old CSS values. Run tsc and the organiser tests; push to the same branch with `[worker-done <ticket>]` in the last commit subject.
