# New event "One event" lock: review fixes, and white Drafts list

Size: 5 files, 200 lines
Repo 123constante/bachata-website. Branch `claude/new-night-b2` ALREADY EXISTS with PR #3065: check it out from origin and add commits. Do not open a new PR. Flag `organiserMatchCreate` stays off.
Full review: `origin/claude/review-3065-r1:docs/review/3065-r1.md`.

## Files (only these, under src/modules/organiser/)
p3/new/sheetsNameDate.tsx, p3/new/useCreateSave.ts, one test file in p3/new/__tests__, p3/r4/R4EventsMatch.tsx, and the one CSS file R4EventsMatch already uses.

## Fix
1. The server refuses a `series.upsert` that changes a repeating row to `one_off` (`format_needs_collapse`), and then every later sync. Lock on the format the SERVER holds, not on `draft.kind`: remember the format the create (or last landed sync) actually sent, and have the early create read the latest draft through a ref so it cannot send a stale format. "Done" in the When sheet re-checks the lock, so a "One event" tapped before the row existed cannot be committed after it exists; when refused, keep the old kind and show the reason line.
2. A server row that is still `one_off` must not be locked (switching back before the weekly change has synced is harmless).
3. Drafts list: in the plain drafts view only (`plain` in R4EventsMatch, flag `organiserMatchDrafts`), the page background is white `#FFFFFF`, not the shell's `#FDFDFD`, over the whole screen at 390x844, including below the last row. No other view changes colour.

## Tests
Tap One event, then the create lands, then Done: the kind stays repeating and no command with format one_off is ever sent. Type changed within 800 ms of the name: the create sends the current format. Server still one_off: One event stays enabled. Plain drafts view has the white class; the normal list does not. Run the new tests against the old code first.

## Done
tsc: 0 errors in touched files. Update the PR body (mention the white Drafts list) so both check scripts exit 0. Handover `docs/briefs/HANDOVER-new-night-b-fix3.md`.
