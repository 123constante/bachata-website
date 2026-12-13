# face-photo tidy E: one busy-forward hook (cleanup, no behaviour change)

Size: 3 files, about 25 lines. Flag `facePhoto` is ON in production: behaviour must be identical.

## Do
The same busy-forwarding `useEffect` is written twice: `src/modules/areas/teacher/finish/FinishYourPage.tsx` (about line 79) and `src/modules/organiser/home/onboarding/dancer4/Dancer4Flow.tsx` (about line 109). Move it into one `useForwardBusy` hook in `src/lib/useForwardBusy.ts` and use it in both.

## Must stay true
Same effect timing, dependencies and cleanup at both call sites. No other file. No handover note file.

## Done when
`npx vitest run` for the FinishYourPage and Dancer4Flow specs and `npx tsc -p tsconfig.app.json --noEmit` pass.
