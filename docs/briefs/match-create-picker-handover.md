# Handover: match-create-picker (dt_65f5ee372278)

Done: flag organiserMatchCreatePicker (default off); R4Shell hides exit bar and bottom nav when the picker asks (R4PickerCtx); StartGate `pick` renders the mockup structure under flag; flag-scoped CSS under [data-mcp="on"]; 3 new tests (flag off = old DOM, flag on = no h1, "My events" link, tiles go, disabled tile disabled).
Checks: vitest src/modules/organiser/p3/new all pass; tsc --noEmit: 0 errors (run on the code commit); check:mojibake clean; eslint 0 errors.
Not verified: no 390x844 pixel measurement against the spec (needs a signed-in organiser with 2+ pages and the flag on a preview); tile y=152.1/h=92.9 and note y=356 unchecked. Line-height values in create.css are a best guess (1.35) - measure first. No PR opened (gh pr / gh api not allowed in this run); CI not run.
Not run: prepush-check.mjs does not exist here.

## PR body to paste
## Verified on real data
- Shapes surveyed: none (look-only change; no data read)
- Checks run: vitest p3/new, tsc, check:mojibake, eslint on touched files
- NOT verified: pixel match on preview; CI jobs

## Phone QA
- Sizes checked: none yet
- Walked: not walked
- Not verified: everything visual at 390x844

0 new fields, 0 new states, 0 GAP
