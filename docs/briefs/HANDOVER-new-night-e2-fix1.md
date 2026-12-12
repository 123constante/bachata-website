# Handover: new-night-e2 fix round 1 (website PR #3073)

Paths are under `src/modules/organiser/p3/` (data = `data/sessions.ts`, new = `new/`).

## Table 1: session fields and states (draft `SessForm`, data/sessions.ts:36)

| Field / state | Shown | Edited | Gap |
|---|---|---|---|
| `type` | new/SheetSession.tsx timeline block + sheet type chips (`pickType` :37) | edit sheet (:37) | none |
| `title` | block, sheet input :64 | sheet :64; blank saves as the type label (:42) | none |
| `start`, `end` | block times, "till late" for no end (:145 area); sheet inputs :68, :71 | sheet :68, :71 | Done checks start, end-before-start (06:00 rule :18, pre-existing); the timeline sorts with the shared 8am rollover (`model/time.ts`), not 06:00, on purpose |
| `levels` | block shows `levels[0]` only; sheet chips :81 | sheet toggle :34 clears to one level | block hides a 2nd level (pre-existing) |
| `roomId`, `roomName` | not shown on the block | kept by edit (`{...x, ...row}`); no room chips in this sheet | a session's room cannot be changed on New event page (only kept) |
| `people` | block pills :154; sheet picker :86-94 | sheet; filtered by role on type change :37 | hidden when the people picker flag is off, still kept |
| flyer prefill | `flyerToDraft.ts:232` (type, title, start, end only) | same sheet | none |
| blank starting rows | `model.ts:109` rows per kind; hidden by `timelineRows` when `untouched` (SheetSession.tsx:16) | Add sheet | `missingForLive` (model.ts) still counts a hidden blank row: only reachable from an older stored draft |

## Table 2: save steps (`savePlan`, model.ts)

| Step | Changed after landing? | Sent on next Go live / Try again? |
|---|---|---|
| `create` | fields synced by the existing early/sync path | unchanged handling |
| `cover` | `forgetCover` before create only | unchanged handling |
| `repeat` | yes (rule edit) | BEFORE: no. NOW: yes, command compared |
| `date:<d>` (add) | yes (a new date adds a new step) | a date whose command differs is re-sent; same command is not |
| `date:<d>` removed | yes | GAP: no remove command exists here. Not built. The server keeps the removed extra date |
| `sessions` | yes: edit, add, remove | BEFORE: no. NOW: yes, whenever the command differs |
| `sessions` emptied | yes | NOW: `{days: []}` is sent (see below) |
| `live` | n/a | sent every time it is not done |

## Fix 1

`useCreateSave.ts`: `landedCmd` remembers the JSON each step sent when it landed; `isDone(step)` is true for `sessions`, `repeat` and `date:*` only while the plan's command equals that JSON (create and cover keep `done.current` alone). Used by every reader that built the plan or `left` lists: probe `left`, plan `left`, the loop skip, the lost-create `left`. `created()` and the `forgetCover` delete only touch `create`/`cover`, unchanged.
The sessions command is deterministic (test (c): an unchanged retry sends it once).
Empty programme: `model.ts` `savePlan` gets `sessionsLanded`; with no sessions left and the step landed it plans `series.set_program` with `{days: []}`. Read `_cmd_series_set_program_p5` on prod (read-only): it accepts an empty `days` array and deletes whatever the payload leaves out, so no block message is needed.
Fix 2: `.nns-quiet` margin-top 10px (`newNight.css:51`).

## Verified / Not verified
Tests: `new/__tests__/resendChangedSteps.test.tsx` (4). Red on the unfixed code: (a), (b), (b2); (c) passes both ways (guards against a double send).
Not verified: no 390x844 browser walk (flag `organiserMatchCreate` off, CSS change is 2px); no real save against prod; extra-date removal is a gap.
