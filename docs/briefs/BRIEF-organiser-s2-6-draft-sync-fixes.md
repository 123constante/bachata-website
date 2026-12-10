# BRIEF S2.6: fix the S2 switch-on blockers in the early server draft (organiserDraftV2 stays OFF)

Size: 4 files, 300 lines.
Branch: `claude/organiser-s2-6-draft-sync-fixes`. One PR, max 5 files, 300 lines. Switch `organiserDraftV2` (OFF at merge; OFF must behave exactly as main).
Owner chose "fix S2 problems first" (2026-12-10, click). No new screen and no new text: this is saves logic only. Design: none (no UI change); the existing "Your draft is saved, but not all of it" card and its words stay as they are. Inventory: write INVENTORY.md and a coverage line (covered N of N) before code.

Source reviews (read them first, on branches): branch `claude/review-2964-r1`, file `docs/review/2964-r1.md` (B3, S1, S2, S3, S4, N1) and branch `claude/review-2963-r1`, file `docs/review/2963-r1.md`. Use `git fetch origin <branch>` then `git show FETCH_HEAD:<file>`.

## Do-not-start check
`src/modules/organiser/p3/new/useCreateSave.ts` has the 800 ms sync (`syncFields`, `fieldsSent`, `again`) and `createCity.ts` exists. If not, STOP and say so.

## Fixes (all in `useCreateSave.ts` unless said)
1. **B3, daily cap.** Prod refuses every change after 100 successful commands per person per 24 h; each 800 ms sync counts. Change the draft sync to: send when the tab becomes hidden (`visibilitychange` to hidden, `pagehide`), when the screen is left (unmount: flush once), and otherwise at most once every 60 seconds while typing. Save always sends. Never more than one send in flight.
2. **N1 (same code).** The leave flush in 1 also covers Back within the old 0.8 s. If a row problem blocks the sync (`draftBlock`), send nothing (as today).
3. **S1.** When a send throws a network failure, set `fieldsSent.current = null` so the next send always goes (server state unknown).
4. **S2.** Save must wait for any sync in flight and any queued one: in `run`, loop `while (syncing.current) await syncing.current` before Save's own send, so the same write never goes twice at the same version.
5. **S3.** Never send `default_city_id: null`. When the city is emptied, leave the key out.
6. **S4.** The server rule `city_follows_venue` (in `apply_aggregate_write_p5`, admin repo migrations; read the function body with a read-only prod SELECT of `pg_get_functiondef`) may refuse an early create that sends the organiser page's city with no venue. Prove it from the function body. If it refuses: the early create and every sync send `default_city_id` only together with a venue of the same city, else leave it out. If it does not refuse, say so with the lines that prove it and change nothing for S4.

## Failure list (test each, name each test in the PR body)
Sync fires on hidden tab; sync fires on unmount once; no second sync inside 60 s while typing; Save sends even inside the 60 s; lost reply then value put back still sends (S1); change during a send then Save sends once, same payload not sent twice (S2); city emptied leaves the key out, never null (S3); S4 case with page city and no venue; switch OFF sends nothing before Save (unchanged); row problem blocks the sync; typed input is kept on every refusal. Run each new test against the unfixed code first and say it failed there.

## Files
`useCreateSave.ts`, `createCity.ts` (only if S4 needs it), the matching tests under `src/modules/organiser/p3/new/__tests__/` (one new file `serverDraft.sync.test.tsx` plus edits to the old timing tests), nothing else. More than 5 files or 300 lines: STOP and say so in the first line of the PR body.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; `npm run test:unit -- src/modules/organiser/p3/new` green; `npm run check:mojibake` clean. PR body filled in place: `## Verified on real data` (read-only counts: open drafts per organiser, busiest 24 h command count), `## Phone QA` (not walked: say so under Not verified; the orchestrator walks it), `## Not verified`. Leave the filled body in your last commit message if you cannot open the PR.
