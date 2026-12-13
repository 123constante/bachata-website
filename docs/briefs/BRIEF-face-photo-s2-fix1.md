# BRIEF face-photo s2 fix round 1 (PR #3120, branch claude/face-photo-s2)

Size: 4 files, 120 lines. Continue the existing branch `claude/face-photo-s2`; same PR. The review blocked it.

## Read
`git fetch origin claude/review-3120-r1 brief/face-photo-s2`, then
`git show origin/claude/review-3120-r1:docs/review/3120-r1.md` and
`git show origin/brief/face-photo-s2:docs/design/face-photo-s2-spec.md`.

## First step: inventory
Add to `docs/handover/face-photo-s2/INVENTORY.md` one row per finding below (file:line before the change), and end the handover with a coverage count (fixed / listed).

## Fix (all with flags.facePhoto ON; flag OFF stays byte-for-byte as main)
1. `knip` red: `FACE_RULE` and `faceWords` unused exports. Drop the `export` keyword where nothing imports them.
2. "Checking your photo" button must be full opacity although disabled (spec case 14).
3. Upload button font weight 400 (spec).
4. No-photo disc (idle and checking) background `rgb(33,33,33)` (spec).
5. Remove button 26x26, background `rgb(192,54,44)` (spec case 12).
6. Unmount during the UPLOAD (check already passed) must still call `onChange`, as flag off does. Unmount during the CHECK still uploads nothing.
7. Same-file-twice test must fail when the input value reset is deleted.
8. Add tests: flag-off DOM unchanged, busy released after a throw, object URL revoked on unmount, dark tone colour, disc and button styles.
9. Curly apostrophes in `faceWords` as `’` escapes; the checking state announced (`aria-live="polite"`).
10. PR body: no "TO FILL" left (both check scripts exit 0).

Where a spec value and this brief disagree, the spec wins.

## Not in scope
Callers' Save/Continue busy wiring (next slice).
