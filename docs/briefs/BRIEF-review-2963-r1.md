# BRIEF: review website PR #2963 r1 (organiser S2.2 server draft, switch organiserDraftV2 OFF)

Size: 1 file, 150 lines

Independent read-only DEEP review (saves flow: typed input must never be lost, idempotency, quota refusals). Repo 123constante/bachata-website, PR #2963, branch claude/organiser-s2-2-server-draft, head 278e694e1f014125b53913b266230c963757dfa0 (verify full sha; if moved, review the new head and say so). No edits to the PR branch, no gh writes. Write docs/review/2963-r1.md on your review branch. First line exactly: `# Review PR #2963 r1, head <full 40-char sha>`, then `## Verdict: PASS|PASS WITH NITS|FAIL`, `## Hard-tier: PASS|FAIL`, and `Safe to merge: YES|NO`.

## Spec
Brief docs/briefs/BRIEF-organiser-s2-2-server-draft.md on branch brief/organiser-s2-2-server-draft. Plan: switch OFF means byte-identical behaviour to main for create. Switch ON: the server row is made once, ~800 ms after a name is typed with a live organiser page chosen, same idempotency key as Save's create step.

## Check
1. Switch OFF: diff of CreateFlow.tsx and useCreateSave.ts against main with the flag false: any behaviour change at all? Trace every new branch to its `flagOn` guard. Prove sessionStorage draft logic is unchanged.
2. Idempotency: early create and Save's create share ONE key (`create|<cmd>`); lost reply then retry gives one row; read-back path correct; no double create on two quick edits, name cleared then retyped, unmount/remount (`?sid=`), StrictMode double effect, debounce timer cleanup on unmount.
3. Typed input never lost: for every refusal (quota open, quota daily, offline, page not live, version clash, other) confirm the form keeps every typed character, no state reset, no navigation. Messages exact: `You have 25 open events. Delete a draft to start a new one.` / `You have started 20 events today. Try again tomorrow or delete a draft.` / offline "No signal. Your text is kept." Verify the real server error strings the regexes match (handover says prod `quota_exceeded ... (cap 25)` and `... (cap 20)`): do the matchers also fire on other messages (false positives)?
4. After an early create, Save sends an upsert of fields typed since: check version/clash handling, emptied fields sent as null (is null accepted for default_* keys by `_cmd_series_upsert_p5`? read admin repo C:/dev/bachata-admin-11april if present, else say not verified), skip when unchanged, the city resolved like Save.
5. Roles: owner and manager create; contributor and interim manager never trigger an early create and see only the existing refusal path.
6. Known gaps in the PR body (reload, leave-without-save leaves a server draft, Remove photo hides once created): are any of these a data-loss or customer-harm bug when the switch is ON? Rate each: blocks switch-on vs later slice.
7. Run `npx tsc --noEmit -p .` and `npx vitest run src/modules/organiser/p3/new` if node_modules available (say if not). Do the tests fail if the flag guard or the shared key were removed (mutation by reading)?
8. Scope: 7 files, +580 (over the 5/400 cap; planner accepted). Only the listed files changed; no admin/DB change; no new dependency; ASCII-only JSX; PR body has Verified, Not verified, Inventory, Verified on real data, Phone QA with no "TO FILL".
Findings with file:line; blocking vs nits separate; each finding names the situation that breaks.
