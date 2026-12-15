# INVENTORY + hand-over: organiser S2.11 (4-step create turns early create on)

Brief: `docs/briefs/BRIEF-organiser-s2-11-v2-create-early-on.md` (branch `brief/organiser-s2-11-v2-create-early-on`).
Branch: `claude/organiser-s2-11-v2-create-early-on`. Switch `organiserDraftV2` stays OFF.

## Inventory (brief items)

| # | Item | Status |
|---|------|--------|
| 1 | `bootDraft` in `CreateStepsV2.tsx` takes `earlyOn`, returns `resume` from `readEarlyResume` (copied lines; a shared export would have touched `CreateFlow.tsx` and a 5th file) | done |
| 2 | `useState(() => bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2))` | done |
| 3 | `useCreateSave({ ..., earlyOn: flags.organiserDraftV2, resume: boot.resume, ... })` | done |
| 4 | Differences with `FormStep` listed below; none that makes the early draft misbehave left unfixed | done |
| 5 | Test file `__tests__/createStepsV2.early.test.tsx`: create before Save (ON), reload resumes (ON), nothing sent (OFF); cases 1 and 2 seen failing on unfixed code | done |

Coverage: covered 5 of 5.

## Item 4: FormStep vs CreateStepsV2 for an early draft

- sessionStorage write of `d` (keeps `created`): identical. No change.
- `exists` ref + forget on unmount (partial / details / discardFailed): identical. No change.
- Leave guard (`leaveNow`, "Leave without saving", `beforeunload`): same forget calls. No change.
- `step` URL param next to `sid`: `landed()` in `useCreateSave` keeps the whole query string, so `step=2` stays after the early create (asserted in test case 1). No change.
- **Early-refused card** (`save.early.s === 'refused'`: no-signal banner / quota card with delete link / Try again via `save.retryEarly()`): FormStep shows it, CreateStepsV2 does NOT. Effect with the switch ON: a refused early create or sync is silent on the 4-step screen; typing is kept and Save still runs the normal path (which shows its own failure card). Not fixed here because the brief says no new screen/text and it does not lose data. **Next step (owner decision):** copy the FormStep block (about 12 lines, existing copy only) into CreateStepsV2 above `{failedCard}`.

## Checks

- `npx vitest run src/modules/organiser/p3/new`: 25 files, 636 tests passed.
- `tsc -p tsconfig.app.json --noEmit`: 24 errors total (baseline 106), 0 in branch files. (The hook blocks bare `tsc --noEmit -p .`: root tsconfig has `files: []`.)
- `npm run check:mojibake`: clean.

## Not verified

- No 390x844 phone walk by this worker; the orchestrator will walk it (switch ON on a preview).
- No Supabase shape survey: the change only routes existing flags into an existing hook; no read path changed.
- PR not opened by this worker (no `gh api` per ticket); filled PR body is in the last commit message.
