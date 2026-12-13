# face-photo tidy D: one refusal hook (cleanup, no behaviour change)

Size: 5 files, about 100 lines. Flag `facePhoto` is ON in production: behaviour must be identical.

## Do
1. `src/lib/facePhoto.ts`: add `export const isFaceRefusal = (v: FaceVerdict): v is FaceRefusalVerdict => v !== 'ok' && v !== 'unchecked';` next to `FaceRefusalVerdict`. Fix the header comment that says the loader pattern was copied from `cutout.ts` (cutout now imports from here).
2. New `src/components/profile/useFaceRefusal.ts`: one hook owning the refusal state the three callers below each write by hand: the refused verdict + object URL, the refusal count, revoking the old URL on replace/clear and on unmount.
3. Use it, and `isFaceRefusal`, in `src/components/profile/AvatarUpload.tsx`, `src/modules/raffle-win/profile/PhotoStep.tsx`, `src/modules/organiser/p3/onboarding/PersonFlow.tsx`.

## Must stay true
- Only what is duplicated moves. Each caller keeps its own busy / upload / unmount-release logic, order of calls and rendered output.
- A refused photo is never uploaded. An object URL is never leaked or revoked while shown.
- AvatarUpload has `url: string | null`; keep whatever it needs for that.
- Do not touch `src/modules/dancer-app/` (isolation rule) or any other file. No handover note file.

## Done when
`npx vitest run` for the face / AvatarUpload / PhotoStep / PersonFlow specs and `npx tsc -p tsconfig.app.json --noEmit` pass.
