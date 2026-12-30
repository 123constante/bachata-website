# Handover: editor missing screens 3 (festival)

Branch `claude/editor-missing-screens-3`, PR #3870. Tickets dt_de697f9af758 (build), dt_8140bc5385da (review fixes, brief `brief/editor-missing-screens-3-fix`).

All six points of the fix brief are done. What changed, what was checked, what was not, and the review findings left open are in `editor-missing-screens-3-pr-body.md`; the PR's own text has to be replaced with it by hand (the worker cannot edit the PR).

## Decisions to check
- A lost answer on create shuts the form (Try again or Start over). Start over clears the typed fields.
- After a part-failed create the admin goes to the draft; the flyer has to be picked again there.
- A draft may still move from a past first day; every other status may not once its date row is before today.
- The first day of a programme cannot be removed: every date counts from it.
