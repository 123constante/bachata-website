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
