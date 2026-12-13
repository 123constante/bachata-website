# Fix round: ev-b3 V1 venue search

Size: 4 files, 120 lines. PR #3149, branch `claude/ev-b3-v1` (already exists: keep working on it, push to it, no new PR).
First: `git fetch origin main brief/ev-b3-v1 claude/review-3149-r1 && git merge origin/main`.
Findings: `git show origin/claude/review-3149-r1:docs/review/3149-r1.md`. Original brief and frames: `git show origin/brief/ev-b3-v1:docs/briefs/ev-b3-v1.md` and `...ev-b3-v1-frames.md`; its rules still apply. Never run `gh api`. Paths are under `src/modules/organiser/p3`.

## Build
Files: `v2/VenueFind.tsx`, `v2/venueFind.css`, `v2/__tests__/venueFind.test.tsx`.
1. All three blocking findings, exactly as each "Fix:" says.
2. Follow-ups worth doing now: the middle dot written as `'·'`; disable rows while a save runs; make the stale-result guard work (request counter); show a loading line and disable "Find it" until venues have loaded.
3. A test for each, failing on the unfixed code first.
Flag off keeps today's DOM and words exactly. Typed text is never lost.

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Commit, push, put `[worker-done <ticket>]` in the last commit subject.

Design: owner-approved frozen mockup `night-timeline.html`; frames in `docs/briefs/ev-b3-v1-frames.md` on `brief/ev-b3-v1`.
