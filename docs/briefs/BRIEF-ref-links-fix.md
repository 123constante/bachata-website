# BRIEF: fix organiser ?ref share link never added (Website, S2 fix)

Size: 2 files, 20 lines (tests included)
Lane: careful (shared links). Branch: claude/ref-links-fix. Owner go-ahead: S2 "build this" 2026-12-06 covers this fix. Switch refLinks stays OFF; do not touch it.

## Bug (proved by a Dell walk of the flag-on preview, 2026-12-06)
With VITE_ENABLE_REF_LINKS on, the organiser "Share this night" sheet still shows the PLAIN link. The `organiser_share_code_v1` call runs and returns 200 with a valid code, but `src/modules/organiser/p3/data/useP3RefLink.ts` line 12 reads `q.data?.share_code`. `fetchShareCode` / `parseShareCode` (`data/analyticsV2.ts` ~141) return `{ code, disabled }`, so `share_code` is always undefined. The unit tests mocked the wrong shape (`{ share_code: 'abc123' }` at `src/modules/organiser/p3/dash/__tests__/refLinks.test.tsx` lines ~36 and ~44), so they passed.

## Build
1. `useP3RefLink.ts`: read `q.data?.code` (keep `q.data?.disabled`).
2. `refLinks.test.tsx`: the `fetchShareCode.mockResolvedValue` mocks use the REAL shape `{ code: 'abc123', disabled: false }`. Run the changed tests against the UNFIXED hook first and confirm they now fail, then fix and confirm green.
3. Add one test that goes through the REAL `parseShareCode` (feed it the raw RPC shape `{ share_code: 'abc123', disabled: false }`, as `analyticsV2.test.ts` does) and then `useP3RefLink`, so a shape mismatch between the parser and the hook can never pass again.
4. Grep `src/modules/organiser/p3` for any other reader of `.share_code` on a parsed `ShareCode` value (not the raw RPC) and fix it the same way; list what you found in the handover.

## Do not
Turn any switch on. Change `shareLinks.ts`, `analyticsV2.ts`, or any screen. Add screens, buttons or text.

## Definition of done
Unit tests green; `npm run lint`. PR body "Verified on real data": the real RPC shape comes from prod (`{disabled, share_code, organiser_id}`), plus honest "Not verified" (no phone walk; the orchestrator re-walks on the Dell after merge).
