# ev-b3 N1: two review follow-ups before the flag-on walk

Size: 5 files, about 80 lines.
Design: no new look. Markup, classes, CSS and copy stay exactly as they are (frozen mockup already matched by #3150 and #3153).

## Inventory first
BEFORE building, write INVENTORY.md (paste it into the PR body): every field, state and option of the two touched surfaces (move date: date row, move sheet, confirm step, done box, Undo; video: chip, video sheet, upload, link, remove) from the admin app, the current Website and the public page, each with file:line, GAPs listed. End with a coverage count.

## Fix 1: move date loses its feedback
Where: `src/modules/organiser/p3/v2/EditorV2.tsx`, `NightBody.tsx`, `NightDate.tsx`.
With no `?night=` in the URL the page shows the first coming night. Moving that night later makes another night the default after reload, so the "Moved to" box and Undo never appear.
Fix: after a successful move (and after Undo), set `?night=<moved date id>` the same way `pickNight` does in EditorV2. Set it early enough that the reload cannot switch night first.

## Fix 2: video can save to every week by mistake
Where: `src/modules/organiser/p3/v2/NightVideo.tsx` and `NightBody.tsx`.
`NightVideo` decides "this date has its own gallery" by comparing two lists, before the date detail has loaded. While it is loading, or when the override equals the usual list, a video can be saved to the series.
Fix: decide from the loaded date detail: own gallery when the date's gallery override is not null (see `dateGalleryOf` in `p3/data/dateFields`). Until the detail has loaded, the video sheet must not be able to save.

## Rules
- Flag `organiserMatchEventPage` only; flag-off behaviour unchanged. The flag stays off.
- One test file: a case for each fix that fails on the unfixed code.
- ASCII only in source. No new dependency, no schema change.
- PR body from the template, filled in; say what was not verified.
