# BRIEF S2.11: the 4-step create (organiserLookCreate) never turns early create on

Size: 3 files, 100 lines.
Branch: `claude/organiser-s2-11-v2-create-early-on` (new, from main after PR #2978). One PR, max 4 files, 200 lines. Switch `organiserDraftV2` stays OFF. No new screen and no new text. Inventory: write INVENTORY.md and a coverage line (covered N of N) before code. Put it in `docs/INVENTORY-organiser-s2-11.md`.

## What is wrong (found by the flag-on phone walk, 2026-12-10)
`src/modules/organiser/p3/new/CreateFlow.tsx` (the older single form, `FormStep`) calls `useCreateSave` with `earlyOn: flags.organiserDraftV2` and `resume: boot.resume`, and its `bootDraft` takes a third argument `earlyOn` and returns `resume` from `readEarlyResume`. `src/modules/organiser/p3/new/CreateStepsV2.tsx` (the 4-step create, used when `organiserLookCreate` is on, and it IS on in production) has its own `bootDraft(kind, landedId)` with no `earlyOn` and no `resume`, and calls `useCreateSave` with neither `earlyOn` nor `resume`. So with `organiserDraftV2` ON and the 4-step create showing, nothing is created early: no draft reaches the server until Save, and a reload does not resume an early draft. The whole draft-sync feature is dead on the screen people actually see.

## Fix
Make `CreateStepsV2.tsx` do exactly what `FormStep` does:
1. `bootDraft` gets the third argument `earlyOn` and the same `resume` logic as in `CreateFlow.tsx` (import `readEarlyResume` and `type EarlyResume` from `./useCreateSave`). Prefer ONE shared `bootDraft` exported from one file and used by both, if that stays inside the diff limit and changes no behaviour of `FormStep`; otherwise copy the same lines.
2. `const [boot] = useState(() => bootDraft(kind.kind, params.get(LANDED_PARAM), flags.organiserDraftV2));` (import `flags` the way `CreateFlow.tsx` does).
3. `useCreateSave({ draft: d, cover, organiser, today, earlyOn: flags.organiserDraftV2, resume: boot.resume, onCreated: ... })`.
4. Check the rest of `CreateStepsV2.tsx` for anything `FormStep` does for an early draft that it does not (for example the sessionStorage write, `exists`, the leave guard, any `save.state` value only `FormStep` handles such as the early-saved state, the `step` URL param next to `LANDED_PARAM`). List each difference in the hand-over; fix only a difference that makes the early draft misbehave here.

## Tests (write first, see them fail on unfixed code)
In a new `src/modules/organiser/p3/new/__tests__/createStepsV2.early.test.tsx`: render `CreateStepsV2` with `organiserDraftV2` ON (mock `flags` the way the existing `serverDraft.*.test.tsx` files do, copy their setup), type a name, advance the clock past the early-create wait, and expect ONE create command sent to the server before any Save tap. Second case: reload (unmount, mount again with the stored draft and landed id) resumes: no second create, typed text kept. Third case: switch OFF, nothing sent before Save (same as today). Run on unfixed code first and confirm cases 1 and 2 fail.

## Done
`npx tsc --noEmit -p .` 0 errors in touched files; `npx vitest run src/modules/organiser/p3/new` green; `npm run check:mojibake` clean. A `.tsx` path changes, so the PR body needs the Phone QA section: say plainly that a 390x844 walk was NOT done by you and the orchestrator will walk it. Open the PR; if gh is not available, leave the filled PR body (Verified on real data block included) in your last commit message. Last commit subject ends with the done signal from your ticket.
