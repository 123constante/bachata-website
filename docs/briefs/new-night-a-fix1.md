# New event page part A: review fixes for PR #3055

Size: 3 files, 120 lines
Repo 123constante/bachata-website. Continue on branch `claude/new-night-a` (PR #3055 exists; open no new PR). Flag `organiserMatchCreate` stays off.

Original brief and design specs: `docs/briefs/new-night-a.md` and `docs/briefs/new-night/*.json` on branch `brief/new-night-a`.
Design is the frozen mockup: spec pixel values win.

## Files (only these)
`src/modules/organiser/p3/new/NewNightPage.tsx`, `newNight.css`, `__tests__/newNightPage.test.tsx`.

## Inventory first
BEFORE changing code, write INVENTORY.md (in the PR body, not a fourth file): every field, state and option of this page from the admin app, the current Website and the public event page, each with file:line, GAPs listed. End with a coverage count.

## Fix
1. Reload loses the typed name. After the early save creates the server row, put `sid` in the URL with `replace`, the same way `CreateStepsV2.tsx` does (`heldSid` effect). Test: reload with that URL keeps the name.
2. `boot.open` is ignored. Redirect to the event, as `CreateStepsV2.tsx` does (`<Navigate to={P3_PATHS.event(boot.open)} replace />`). Test it.
3. `.nn-dt` must be 31px tall like the spec (now `min-height: 44px`, everything below sits 13px low). Same for the back link: spec 40px. Keep a 44px touch area with a `::after` overlay that takes no layout space.
4. Back link: spec has a plain space after the arrow, not `&nbsp;`.
5. Tests: add a no-signal early-save case (banner + Try again, typed name kept); make the `Go live` test use a named draft and prove no save/publish call follows the tap.

## PR body (edit #3055)
- Add the INVENTORY section the original brief asked for. List as a GAP for later parts: the flyer handoff (`flyerHandoffFor`) is not read by the new page.
- Fill every verification and Phone QA line; the `gate` check is red. Both check scripts must exit 0.
