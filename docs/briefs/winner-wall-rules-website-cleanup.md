# Brief: cleanup after winner rules (sweep findings, behaviour must NOT change)

Size: 4 files, 40 lines. Branch: claude/winner-rules-cleanup (new, off main). One PR. NEVER run `gh api`. Design: none, non-UI. Flag raffleWinnerRules unchanged.

## Do (all four, nothing else)
1. src/lib/staleChunk.ts: stop exporting `optionalAssetLoadsInFlight` (used only by its test); make the test assert through `isOptionalAssetPreloadError` / `withOptionalAssetLoad` instead. Keep every existing assertion's meaning (Safari message with load in flight -> true; counter 0 -> false; resolve and reject return to 0; overlap).
2. src/lib/staleChunk.ts: drop the redundant `msg.includes('/mediapipe/')` check inside `isOptionalAssetPreloadError` (the in-flight counter covers the only /mediapipe/ import, cutout.ts loadFace). Adjust the test lines that relied on the message match.
3. src/modules/raffle-win/profile/cutout.ts lines 2-4: fix the stale header comment (face path is self-hosted from /mediapipe/; only the segmenter load() still uses the CDN). Comment only. Do NOT touch any code in this file.
4. public/mediapipe/0.10.14/vision_bundle.mjs: strip the last line `//# sourceMappingURL=vision_bundle_mjs.js.map` (map file not shipped). Keep the file otherwise byte-identical.

## Do not
Touch load()/cutOutPerson, flags, CSP, catchallGate.test.ts pins (if a pin hashes/sizes the mjs, update exactly that entry), any other file.

## Verify
`npx vitest run src/lib src/modules/raffle-win app tests/wasmCsp.test.ts`, tsc 0 errors in touched files, check:mojibake, check:images / any size guard on public/mediapipe. PR body: `## Verified on real data` and `## Phone QA` sections (cleanup, no screen change: say so), "Removed: n files, n lines" line. Last commit subject ends with the worker-done tag.
