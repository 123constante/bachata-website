# Brief: raffle cut-out no-bounce, fix2 (PR #2945, branch claude/raffle-cutout-no-bounce)

Work ON the existing branch `claude/raffle-cutout-no-bounce` (head aa48270bd). Do not open a new PR. Flag VITE_ENABLE_RAFFLE_PHOTO_CUTOUT stays OFF.

Size: 3 files, 45 lines

## Why
Opus re-review: `cutOutPerson` in `src/modules/raffle-win/profile/cutout.ts` awaits `load()` with no time limit. If the library load hangs (blocked or stalled network), the winner's photo step waits forever. `hasFace` already races an 8s timer; `cutOutPerson` does not.

## Do (max 3 files)
1. `src/modules/raffle-win/profile/cutout.ts`: in `cutOutPerson`, race `load()` against an 8000 ms timer. On timeout: set the module `loading = null`, clear the timer, return `null` (caller keeps the original upload). Same shape as the timer in `hasFace`. A late result of the abandoned load must not throw an unhandled rejection (`.catch(() => {})` on it).
2. `src/modules/raffle-win/profile/__tests__/cutoutNoReload.test.ts`: add a test with fake timers where the load never resolves (mock the dynamic import or `withOptionalAssetLoad` so it returns a never-resolving promise). Advance 8000 ms. Expect `cutOutPerson` resolves `null`, and a second call starts a new load (loading was reset). Keep the two existing tests.
3. `.gitattributes`: add `*.tflite binary` next to the other binary lines (CRLF rule would corrupt the model file).

## Not in scope
No change to flags, other files, or the face check. Do not touch `public/mediapipe`.

## Check
`npx vitest run src/modules/raffle-win/profile` green, `npx tsc --noEmit` clean. Run the new test against the unfixed code first and confirm it fails.
