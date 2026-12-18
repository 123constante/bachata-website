# Handover: going faces C (screen)

Branch `claude/going-faces-c-ui`, PR #3493. First worker dt_0d80be289973 (screens, PARTIAL); finish worker dt_ebbf7c7c3536 (types + e2e).

## Done
- New RPC wrapper `fetchNightsGoingFaces` (get_nights_going_people_v1), hook option `useNightGoing({ faces: true })`, `useNightsGoingFaces`.
- Event page faces tile + line (blurred placeholder names signed out), `GoingSheet.tsx` (gate signed out, names + dancer links signed in, initial = no link). `EveryoneGrid.tsx` deleted.
- Unit tests: `src/modules/going/__tests__/goingFaces.test.ts`, `tests/client/rsvpBlock.test.tsx`.
- Finish (dt_ebbf7c7c3536):
  - `src/integrations/supabase/types.ts`: `get_nights_going_people_v1: { Args: { p_limit?: number; p_occurrence_ids: string[] }; Returns: Json }`, matching prod `pg_get_function_arguments` (`p_occurrence_ids uuid[], p_limit integer DEFAULT 8` -> jsonb).
  - rpcLoose cast KEPT in goingRpc.ts: one shared `call()` serves all eight going RPCs; typing just this one would add a second call path. Drop rpcLoose for all of them in one follow-up.
  - e2e `tests/e2e/going-faces-geometry.spec.ts` + harness `tests/e2e/harness/goingFacesHarness.tsx` (real RsvpBlock -> tile -> GoingSheet at 390x844 and 360x640, RPCs route-mocked with prod shapes; the going switch module is served with the switch on because dev builds fold it off). Added to `test:e2e` by name; knip entry widened to `tests/e2e/harness/*.tsx`.
  - Proven: 6/6 pass on the branch, 6/6 fail on origin/main 0e060d4 (no faces tile).
  - Gate labels: unchanged. The spec JSON (c2) says "Continue with Google" / "Continue with WhatsApp", which is what the screen shows; both open `/auth?mode=signup&returnTo=<same night>` (e2e + unit test).

## Not verified
- /event SSR route itself (500s with the placeholder key in the sandbox); the e2e uses the repo's harness pattern instead.
- Vercel preview walk (proxy denies *.vercel.app from the sandbox).
- PR body not updated from here (gh api not allowed in this run): the body to paste is in the PR hand-off report.

## Status
- tsc run on the finish commit: 0 errors repo-wide (0 in branch files).

## PR body to paste (both check scripts exit 0)

Going faces C: the event page "Who's going" faces tile, name line and people sheet on get_nights_going_people_v1 (frozen spec docs/design/who-going-spec on brief/going-faces-c). Finish commit adds the generated Supabase type for the function and a 390x844 + 360x640 e2e check.

## Verified on real data
- Shapes surveyed: prod read-only, get_nights_going_people_v1 over 200 live nights (last 30 days on): 173 at 0 going, 20 at 1-5, 4 at 6-30, 3 over 30, max 50; 180 initial faces vs 33 dancer faces; longest dancer first name 26 characters. Function signature from pg_proc: (p_occurrence_ids uuid[], p_limit integer DEFAULT 8) returns jsonb.
- Checks run: npx tsc --noEmit -p . (0 errors), node scripts/check-knip.mjs (pass), vitest going + RsvpBlock suites (444 passed), new e2e going-faces-geometry.spec.ts 6/6 on the branch and 6/6 failing on main, check:mojibake, check:integrity.
- NOT verified: the real /event SSR route (placeholder key in the sandbox) and the Vercel preview (proxy blocks *.vercel.app); the e2e mounts the real RsvpBlock in the dev server instead.

## Phone QA
- Sizes checked: 390x844 and 360x640 (Chromium, e2e harness, 50 going, 25-character names).
- Walked: signed-in tile (5 faces, long line truncates, no sideways scroll), sheet (50 names truncate inside their cells, sheet scrolls to Close, Close closes), signed-out tile (blurred names), gate (both buttons at least 44px, inside the screen, open /auth sign-up returning to the same night).
- Not verified: a real phone and the Vercel preview.
