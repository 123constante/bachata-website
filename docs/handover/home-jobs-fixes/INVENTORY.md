# Inventory: Organiser Home jobs (failed / loading / Resend / InviteReadySheet)

Ticket dt_eb56982968ca. Taken from the branch after the fix (paths under `src/modules/organiser/p3/`). Tests are not counted.

| Use | Where | What it does | Covered by |
|---|---|---|---|
| `jobs.failed` | r4/R4HomeMatch.tsx (hero line) | "Could not load some jobs. Try again" | r4HomeJobsFixes "one read fails" |
| `jobs.failed` x4 | r4/R4HomeBell.tsx (panel error, empty fallback, "!" pip, aria label) | error line above the rows that loaded; "!" pip | r4HomeJobsBell "read error", r4HomeJobsFixes "one read fails" |
| `jobs.loading` | r4/R4HomeBell.tsx (empty line) | "Loading..." while home / requests / invites read | r4HomeJobsFixes "invites still loading", r4HomeJobsShared viewer |
| `resend.*` (Home, kept store) | r4/useR4Jobs.ts `startResend` / `useR4Resend` | module memory, owner = signed-in user id, `withTimeout(SAVE_TIMEOUT_MS)` | r4HomeJobsFixes (10 cases) |
| `jobs.resend.*` x3 | r4/R4HomeMatch.tsx (busy word, run, error) | any Resend error, named, under the hero button | r4HomeJobsShared, r4HomeJobsFixes |
| `jobs.resend.*` x5 | r4/R4HomeBell.tsx (row error, lost-row error, busy, run) | row error; error whose row left the list | r4HomeJobsBell, r4HomeJobsFixes "invite closed" |
| `resend.*` (old inline list) | r4/R4Home.tsx WaitingList | flag-off path: `networkMode: 'always'` + `resendFailure` words | r4HomeInviteResend |
| `resend.*` (event page) | v2/ClassInvites.tsx | `resendFailure` words; closed re-reads the list | classInvites "signed out", "closed" |
| `InviteReadySheet` | r4/R4HomeBell.tsx `R4ResendReady` (drawn by r4/R4Shell.tsx OUTSIDE R4JobsProvider) | Home's sheet, survives pushed page / calendar | r4HomeJobsFixes "leave Home", "calendar link" |
| `InviteReadySheet` | r4/R4Home.tsx, v2/ClassInvites.tsx, v2/UnclaimedTeachers.tsx | unchanged (own screens) | existing tests |

Signed-out check: `data/sessionEnded.ts` `isSessionEndedError`, used by `data/deleteDraft.ts`, `v2/ClassInvites.tsx` (`resendFailure`) and `tickets/promo/promoModel.ts` (moved from its local `isSignedOutError`; no second copy). Covered by `data/__tests__/sessionEnded.test.ts`.

Coverage: 18 uses listed, 18 with a test.

## Round 2 (ticket dt_506f2d427cd9): kept Resend state, taken at eb3cac0 BEFORE the fix

Paths under `src/modules/organiser/p3/r4/`. R = read, W = write.

| State | Where (eb3cac0) | R/W | GAP |
|---|---|---|---|
| `rs` (all four) | useR4Jobs.ts:80-82 | decl | one `ready` slot, no queue |
| `rs.owner` | useR4Jobs.ts:93 (`useR4Resend` effect) | R+W | GAP B: reset only while a consumer is mounted |
| `rs.owner` | useR4Jobs.ts:94, 100, 107, 115 | R | - |
| `rs.ready` | useR4Jobs.ts:95 (`closeReady`) | W | - |
| `rs.ready` | useR4Jobs.ts:111 (`call.then`) | W | GAP A: no order / invite check, replaces an open sheet |
| `rs.busyId` | useR4Jobs.ts:100 (R), 104, 109, 117 (W) | R+W | - |
| `rs.error` | useR4Jobs.ts:104 (W), 110 (R+W), 117 (W) | R+W | GAP A: a stale reply clears a newer request's error |
| catch | useR4Jobs.ts:114-119 | - | GAP D: no `save_failed` report (left useMutation) |
| reset | useR4Jobs.ts:123 `resetR4Resend` (tests) | W | - |
| `resend.busyId/error/ready` | useR4Jobs.ts:183-186 (hook output) | R | - |
| `jobs.resend.*` | R4HomeMatch.tsx:144, 145, 207 | R | - |
| `jobs.resend.*` | R4HomeBell.tsx:55, 65, 71, 73, 103 | R | - |
| `R4ResendReady` drawn | R4Shell.tsx:158 | R | GAP C: drawn over every Organiser page, pushed forms too |
| `InviteReadySheet` drawn | R4HomeBell.tsx:43 (`R4ResendReady`) | R | GAP A: not keyed by request, "Copied" carries over |
| `InviteReadySheet` drawn | R4Home.tsx:178, v2/UnclaimedTeachers.tsx:62, 105, v2/ClassInvites.tsx:230 | own state | out of scope (not the kept store) |

Coverage (before): 15 rows, 5 GAPs (A x3, B, C, D).

### After the fix (round 2)

| GAP | Fixed at | Covered by (r4HomeJobsFixes.test.tsx) |
|---|---|---|
| A one slot | useR4Jobs.ts:85-94 (`queue` = lostReadyQueue, `delivered` per invite), 129-141 (`call.then` order + invite check) | "two teachers, the first reply late", "same teacher twice, the older reply last" |
| A stale reply clears a newer error | useR4Jobs.ts:133 (error carries `seq`; cleared only by a reply as new or newer), 148 | "an older reply landing after a newer timeout keeps the newer error" |
| A "Copied" carries over | R4HomeBell.tsx:44 (`key={r.ready.seq}`) | by construction (key per request); no test |
| B cleared only while mounted | useR4Jobs.ts:98 `clearFor`, 100-105 `listenForSignOut` (SIGNED_OUT, installed on first Resend), 122 | "sign out with Home not mounted, sign back in: nothing kept" |
| C sheet over any page | R4Shell.tsx:158 (`on={matchHome && !pushed}`), R4HomeBell.tsx:42-44 | "leave Home (pushed page) ... on return to Home" (updated), "calendar link" |
| D no save_failed report | useR4Jobs.ts:145 | "failed Resend: reported as save_failed once" |

Coverage (after): 15 rows, 5 GAPs, 5 fixed; 6 of 6 GAP fixes with a test except the "Copied" key (by construction).
