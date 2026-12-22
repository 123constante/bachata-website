## Summary
- Organiser Home jobs, six fixes (brief `docs/briefs/BRIEF-home-jobs-fixes.md`, ticket dt_eb56982968ca).
- Resend keeps its new link: the invite details are captured at tap time and the result is held in module memory above the Organiser screens (tied to the signed-in user id, reset when the user changes or signs out). `R4ResendReady` is drawn by R4Shell OUTSIDE `R4JobsProvider`, so a reply that lands on a pushed page shows there, and one that lands on the calendar shows on return.
- No reply: Resend runs under `withTimeout(SAVE_TIMEOUT_MS)` (now exported from shared/venueAdd.ts); offline or time limit = "No reply. The old link may have stopped working. Tap Resend again."; buttons are enabled again; a late reply still opens the sheet. The old inline list (flag off) gets `networkMode: 'always'`.
- `permission_denied: invite_closed` (read on prod) = "This invite is closed. They may have joined already.", the waiting list is read again, no Try again; the error stays visible after the row has gone.
- Resend errors name the teacher ("Resend to Ana: ...") and show in the hero under the button whatever row failed, so they are visible with the bell closed.
- A failed join-requests or invites read keeps the rows that loaded: bell pip "!", error line with Try again above the rows, hero line "Could not load some jobs. Try again". Loading includes `invites.isPending` when organiserClassInvites is on. The no-teachers read stays silent.
- One shared signed-out check, `data/sessionEnded.ts` `isSessionEndedError` (42501 / PGRST301 / JWT expired / authentication_required / not signed in; `permission_denied:` refusals are NOT signed out except `permission_denied: authentication_required`). Moved from promoModel's local `isSignedOutError` (imported back, no second copy). Used by Delete draft and both Resends (Home and event page). `must()` in ClassInvites now keeps the error code.
- Round 2 (brief `BRIEF-home-jobs-fixes-r2.md`, ticket dt_506f2d427cd9), four review findings:
  - A: unsent sheets wait in a queue (`lostReadyQueue`, one entry per invite with the request's sequence number). A reply for another teacher waits behind the open sheet; a newer reply for the same invite replaces its entry (sheet keyed by sequence, so "Copied" resets); a reply older than one already delivered for that invite is dropped, also after its sheet was closed, and never clears a newer request's error.
  - B: the kept link and error are cleared on sign-out from an auth listener (`SIGNED_OUT`, installed on the first Resend), wherever the user is.
  - C: the sheet is drawn only on match Home (not over a pushed page or form); the kept state survives meanwhile and shows on return. The test that expected it on a pushed page now expects it on return to Home.
  - D: a failed Home Resend reports `save_failed` once per failed tap (`reportClientErrorLazy`), as the MutationCache did before it left useMutation.
- Shared cause named: none outside the brief beyond exporting `SAVE_TIMEOUT_MS`.

## Verified on real data
- Shapes surveyed: read-only prod SELECT (stsdtacfauprzrdebmzg) of the function bodies: organiser_class_invite_resend_v1 raises `permission_denied: not_found_or_not_member` and `permission_denied: invite_closed`; organiser_delete_draft_v1 raises `not_signed_in:`, `series_not_found:`, `permission_denied: only an owner...`, `not_a_draft:`; anon has NO execute on either, so a signed-out call gets Postgres 42501 "permission denied for function". These exact strings are the test inputs. No personal data read, no writes.
- Checks run: new tests run against the unfixed code first (12 + 2 failed there, all pass now): r4HomeJobsFixes.test.tsx (10), data/__tests__/sessionEnded.test.ts (matrix), classInvites.test.tsx (+2 event-page Resend). `npx vitest run src/modules/organiser` all green after the matchHomeShell mock fix; `npx tsc --noEmit -p .` 0 errors; `npm run check:mojibake` clean; `node scripts/check-knip.mjs` 565 = baseline; eslint on touched files: only 3 pre-existing errors on untouched lines.
- Round 2 checks: 6 new or changed tests in r4HomeJobsFixes.test.tsx run against eb3cac0 first (6 failed there, all 15 pass now); `npx vitest run src/modules/organiser` 609 files green; `npx tsc --noEmit -p .` 0 errors; check:mojibake clean; check-knip 565 = baseline. No new prod read was needed (no new data shape; the Resend reply shape is unchanged).
- NOT verified (round 2): no browser walk was run; reply ordering is proven in jsdom only.
- NOT verified: no browser walk was run (the planner walks it); no live Resend or Delete against prod (no writes allowed); `npm run pre-ship` and the full lint chain not run; PR CI checks not seen from this worker.

## Phone QA
- Sizes checked: 390x844 not walked by this worker (planner walks it); layout change is one note line and a red pip variant using existing classes.
- Walked: none in a browser; jsdom flows: Resend then leave Home, Resend then calendar and back, offline, time limit, signed out, closed invite, partial read failure, invites loading.
- Not verified: real phone rendering of the "!" pip and the hero jobs error line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAiVt7QwFaceYtJmsy
