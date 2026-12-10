# BRIEF: review website PR #2964 r1 (organiser S2.2b draft fixes, switch organiserDraftV2 OFF)

Size: 1 file, 120 lines

Independent read-only DEEP review (saves flow: typed input must never be lost, idempotency, version clash). Repo 123constante/bachata-website, PR #2964, branch claude/organiser-s2-2b-draft-fixes, head c571cd28b77f05bcbde4a046e560a1a3d12ded60 (verify full sha; if moved, review the new head and say so). No edits to the PR branch, no gh writes. Write docs/review/2964-r1.md on your review branch. First line exactly: `# Review PR #2964 r1, head <full 40-char sha>`, then `## Verdict: PASS|PASS WITH NITS|FAIL`, `## Hard-tier: PASS|FAIL`, and `Safe to merge: YES|NO`.

## Spec
Brief docs/briefs/BRIEF-organiser-s2-2b-draft-fixes.md on branch brief/organiser-s2-2b-draft-fixes (coverage table in docs/handover/2026-12-10-organiser-s2-2b-draft-fixes.md on the PR branch, and the review of S2.2 on branch claude/review-2963-r1, docs/review/2963-r1.md, blockers B1 and B2). Files: src/modules/organiser/p3/new/CreateFlow.tsx, useCreateSave.ts, __tests__/serverDraft.flagOff.test.tsx. INVENTORY.md rows are in the handover doc.

## Check
1. B1: every key the early create carried and the form later emptied is sent from the one EMPTIED_VALUE table: default_passes [] (never null), others null. Read the admin dispatcher (C:/dev/bachata-admin-11april, _cmd_series_upsert_p5 and its handler) and say which keys really accept null; say "not verified" if the repo is absent.
2. B2: reload after early create with matching sid and this tab's marker keeps the stored draft and syncs what was typed since. Two tabs, sid mismatch, marker missing, reload before and after the sync landed: nothing lost, nothing sent twice, no wrong version.
3. Debounced sync (~800 ms): one key per send, change during a send is sent after, undone value written again, emptied later-added keys cleared, Save taking over stops the sync and the marker, onboarding refusal stops auto sync, unmount clears timers, StrictMode double effect.
4. Typed input never lost for every refusal (offline, version clash, quota, page not live, other): form keeps every character, message shows, Try again works. Do any matchers fire on other messages?
5. Switch OFF: diff against main with the flag false: any behaviour change? Trace every new branch to its flag guard.
6. Run `npx tsc --noEmit -p tsconfig.app.json` and `npx vitest run src/modules/organiser/p3/new` if node_modules available (say if not). Would the new tests fail if B1 or B2 were reverted (mutation by reading)?
7. Scope: 4 files incl. handover doc, +352; no admin/DB change; no dependency; ASCII-only JSX (HTML entities); PR body has Verified, Not verified, Verified on real data, Phone QA with no "TO FILL".
Findings with file:line; blocking vs nits separate; each finding names the situation that breaks. End with a "Not reviewed" list.
