Fixes P536 and P531 (brief `organiser-lost-save`, v2).

- **P536 (keptVenuePick):** after the gate's checklist, "Back to your event" lands on the event page, and only EventPage and R4Night pass a kept Details / Prices edit on to its screen. The v2 editor page (`R4EditorGate` -> `EditorV2`, weekly and one-off events) didn't, so Details came back showing the stored venue. Fix: `KeptForward` in `onboarding/gate.ts`, mounted by `v2/EditorGate.tsx`. Every Details field is kept the same way (inventory in `docs/handover/organiser-lost-save-inventory.md`), and Prices is covered by the same forward.
- **P531 (classResendTimeLimit):** event-page Resend now uses Home's rules: `networkMode: 'always'`, `withTimeout(call, SAVE_TIMEOUT_MS)` and `resendFailure` / NO_REPLY_COPY. When the phone is offline or the time limit passes, the button can be tapped again. A late reply to the last tap still shows its link. It is still a useMutation, so the error is reported as before.
- Files outside the brief's list: `v2/EditorGate.tsx` (the page that needed the forward) and the two test files. Shared cause: the forward is now written three times (EventPage, R4Night, gate.ts). A follow-up should make the first two call it.

## Verified on real data
- Shapes surveyed: none on prod this run (the Supabase connector was not queried, for context budget). Tests use the repo's prod-shaped fixtures (`wsFixtures` oneoff) and the `contact_confirm` refusal DETAIL from the walk.
- Checks run: vitest src/modules/organiser (610 files, 18854 passed); new tests fail on main (keptVenuePick 1 of 4, classInvites 2 of 19) and pass here; tsc 0 errors; check:mojibake clean.
- NOT verified: prod shape survey; check-knip (knip cannot load vite.config.ts in this sandbox, so the new exports were checked by hand); full lint chain and pre-ship; browser walk; PR checks.
## Phone QA
- Sizes checked: 390x844 not walked this run (no layout or wording change: same screens and copy).
- Walked: none. Owner walk: first event, Details, Change the place, Save with contact unconfirmed, Not now, then Continue and Back to your event; event-page Resend in airplane mode.
- Not verified: the 390x844 and 320 walks, and the Vercel preview URL (no VERCEL_TOKEN or gh in this run).
