# Handover: Add next month, signed out while saving (PR #3538)

**Left to do:** paste the block below over the bot's description on PR #3538. The worker could not: `gh pr edit` is refused in cloud sessions and the brief forbids `gh api`. Until then its two sections read TO FILL and it cannot merge.

**Next, if wanted:** the no-signal case described at the top of the body.

---

**Read first (brief step 4).** Skipping the re-read in `add()` alone does not fix the bug. `useSendPlan` (`data/dates.ts`, not in the Files list) invalidates the course read after every send, and that refused read still replaces the sheet. I left `dates.ts` alone and, inside `add()`, cancel that read for `signedOut` (`cancelQueries`). For the same reason the existing test row expects one read (before + 1), not none.

**Same bug, not fixed here:** with no signal, if the read fails as well as the write, the load error also replaces the sheet (confirmed with a throwaway test). Shared cause: `useSendPlan`'s invalidation plus `WorkspaceGate` showing the error whenever a re-read fails (`screens/EventPage.tsx`).

## Refusal states (INVENTORY)
Only the organiser's sheet is involved; the admin app and public page have no part in it. Lines are in `AddMonthSheet.tsx` (sheet) and `model/addMonth.ts` (model).

| Kind (model line) | Line shown | Button (sheet 136-139, words 101-103) | Re-read after refusal (sheet 80-83; `useSendPlan` always invalidates) |
|---|---|---|---|
| offline (125) | No signal line | Try again | none from `add()`. GAP: a failing invalidated read replaces the sheet |
| signedOut (129) | signed-out line | Sign in again | none from `add()`; invalidated read cancelled. GAP: a later tab-focus refetch is not covered |
| taken (132) | date already has a date, with Skip this date when named (sheet 96, 100) | Add, disabled while the date clashes | yes |
| conflict (133) | someone else changed it, or the taken date if the re-read shows one (sheet 98-99) | Add | yes |
| closed (139-141) | paused / ended / not live | Add, disabled; button gone once the re-read shows the course is closed | yes |
| other (134-138, 142) | own words per refusal | Add | yes |

Coverage: 6 / 6 states listed; 2 with a gap noted (offline, signedOut tab-focus).

## Checks run, per CI job step (local)
| Job / step | Result |
|---|---|
| typecheck: `tsc -p .` and `-p tsconfig.app.json` | pass, 0 errors |
| typecheck: rpc-typing, wallclock-brand | fail, same output on `main` |
| Source Integrity: integrity guard, mojibake, artifact policy, P3-specs-not-skipped, entry-point, going-legacy | pass |
| Source Integrity: check:images, lint:architecture, onboarding-write-doors, p3-refusal-reasons | fail / cannot run, same output on `main` |
| knip | pass |
| dancer-area isolation | pass |
| eslint, the 2 files | 0 errors, 3 warnings |
| unit, 4 shards | shards 1 and 4 pass; shard 2: 10 failed, shard 3: 7 failed (live-database contract tests and `integrityCouldNotRun`; not compared with `main`) |
| addMonth screen tests | 22 / 22 pass; 2 failed on the unfixed code |
| perf budget: build | pass |
| perf budget: bundle, first-load, chunk-cycles, lazy CSS | fail / cannot measure, same exit codes on `main` |
| e2e smoke | 137 passed, 3 failed (ambassador queue, dancer photo); same with `main`'s sheet |
| e2e P3, 3 shards | 53 passed; 8 failed / 45 passed; 6 failed / 46 passed. Onboarding "no dancer row" and the 390x844 page/person failures repeat with `main`'s sheet; other sizes not compared |

Preview URL: none found (`claude/*` branches get no Vercel deployment).

## Verified on real data
- Shapes surveyed: read-only counts of course series on prod: 10 live (1 with breaks), 8 ended (1 with breaks), 2 archived; none without a class total.
- Checks run: screen tests (new one failed before the fix), browser walk at 390x844 with mocked data before and after, one low-effort code review (no findings), CI steps in the table above.
- NOT verified: a real expired session against prod; CI results on GitHub (not read); pre-ship.

## Phone QA
- Sizes checked: 390x844
- Walked: All dates, Add next month, one class fewer, Add, signed-out refusal with the course read refused and allowed. With `main`'s sheet the refused case showed the load error; with the fix the sheet stays, "Sign in again" is 44px high, no sideways scroll.
- Not verified: a real phone; the sign-in round trip in a browser (covered by the screen test); other sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEdqT9xUKF1GnoebXT
